import type Phaser from 'phaser';
import { playEnding } from '../ui/endingPlayer';
import { claimTab, showOtherTabNotice, takeOverTab } from './tabLock';
import { AudioManager } from '../audio/audioManager';
import {
  resolveBossBgmTrack,
  resolveWorldBgmTrack,
  type BgmTrackId,
} from '../audio/bgmTracks';
import type { JlsSession } from './jlsGate';
import { getTotalScore, syncRanking } from './ranking';
import { loadGameContent, type LoadedGameContent } from '../content/loader';
import type { CollectibleKind, EncounterPlacement, PlayMode, StageConfig, WorldConfig } from '../content/types';
import { createPhaserGame } from '../game/createGame';
import type { StageScene } from '../game/StageScene';
import {
  applyAttemptToProgress,
  applyStageClearToProgress,
  createInitialProgress,
  getItemAccuracyPercent,
  getLocalDateString,
} from '../learning/mastery';
import { INITIAL_HP, StageSession } from '../learning/session';
import { computeDifficulty, scaleBossAttack, type Difficulty } from '../learning/difficulty';
import type {
  GameState,
  LearningProgress,
  Question,
  SavedCheckpoint,
  UserSettings,
} from '../learning/types';
import { DB_NAME, DEFAULT_SETTINGS, KotoStorage } from '../storage/storage';
import {
  advanceSpellGauge,
  createInitialSpellGaugeState,
  getComboTier,
  getHpTier,
  selectAnswerAnnouncement,
  shouldShowTouchControls,
  type ArcadeCalloutTone,
  type SpellGaugeState,
} from '../ui/arcadeState';
import { enableDialogKeys } from '../ui/dialogKeys';
import { renderRanking, type RankingState } from '../ui/rankingDialog';
import { I18nService, isUiLanguage, UI_LANGUAGES, type UiLanguage } from '../ui/i18n';

export interface DebugSnapshot {
  readonly state: GameState;
  readonly stageId: string | null;
  readonly hp: number;
  readonly score: number;
  readonly combo: number;
  readonly visualCombo: number;
  readonly spellSegments: number;
  readonly spellReady: boolean;
  readonly combatCameraActive: boolean;
  readonly cameraZoom: number;
  readonly activeBgmTrack: BgmTrackId;
  readonly recordedBgm: boolean;
  readonly solvedCount: number;
  readonly totalEncounters: number;
  readonly playerX: number;
  readonly autoWalkToGoal: boolean;
  readonly hero: ReturnType<StageScene['getHeroMotion']> | null;
  readonly items: ReturnType<StageScene['getItems']>;
  readonly endingPlaying: boolean;
  readonly badges: ReturnType<StageScene['getBadges']>;
  readonly activeQuestion: Question | null;
}

declare global {
  interface Window {
    __KOTO_DEBUG__?: {
      getSnapshot: () => DebugSnapshot;
    };
  }
}

function getEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element #${id}`);
  return el as T;
}

/** Lets the stage-clear fanfare finish before the result music starts. */
const CLEAR_BGM_DELAY_MS = 1700;

export interface GameOptions {
  readonly bossWorld?: number;
  readonly launchLanguage?: UiLanguage;
  readonly session?: JlsSession;
}

export class GameController {
  private readonly i18n = new I18nService();
  private readonly audio = new AudioManager();
  private readonly storage: KotoStorage;
  private previewStage: StageConfig | undefined;

  private readonly bossWorld: number | undefined;
  private endingPlaying = false;
  private readonly launchLanguage: UiLanguage | undefined;
  private readonly jlsTicket: string | undefined;

  constructor(options: GameOptions = {}) {
    this.bossWorld = options.bossWorld;
    this.launchLanguage = options.launchLanguage;
    this.jlsTicket = options.session?.ticket;
    // Progress is kept per JLS user: on a shared device nobody plays, or ranks with, another student's record.
    const userDb = options.session ? `${DB_NAME}:${options.session.uid}` : DB_NAME;
    this.storage = new KotoStorage(this.bossWorld === undefined ? userDb : 'koto-quest-boss-preview');
  }

  private content: LoadedGameContent | null = null;
  private progress: LearningProgress = createInitialProgress();
  private checkpoint: SavedCheckpoint | null = null;
  private settings: UserSettings = DEFAULT_SETTINGS;

  private state: GameState = 'BOOT';
  private stateBeforePause: GameState = 'PLAYING';
  private selectedMapStageId = 'stage-1-1';
  private session: StageSession | null = null;
  private phaserGame: Phaser.Game | null = null;
  private activeStageScene: StageScene | null = null;

  private attemptSerial = 0;
  private answerBusy = false;
  /** The difficulty this stage was started with (ADR-010). */
  private stageDifficulty: Difficulty = computeDifficulty({});
  private resumeAfterSettings = false;
  private selectedChoiceIndex = 0;
  private encounterEnteredAtMs = 0;
  private challengeTimerId: number | null = null;
  private challengeRemainingMs = 0;
  private toastTimerId: number | null = null;
  private calloutTimerId: number | null = null;
  private scoreDeltaTimerId: number | null = null;
  private keyHintFadeTimerId: number | null = null;
  private spellGauge: SpellGaugeState = createInitialSpellGaugeState();
  private visualCombo = 0;
  private lastDisplayedScore = 0;
  private lastDisplayedHp = INITIAL_HP;
  private masteryBoxBeforeStage = new Map<string, number>();

  // DOM References
  private readonly viewError = getEl<HTMLElement>('view-error');
  private readonly errorMessage = getEl<HTMLElement>('error-message');
  private readonly viewHome = getEl<HTMLElement>('view-home');
  private readonly homeProgressPill = getEl<HTMLElement>('home-progress-pill');
  private readonly viewWorld = getEl<HTMLElement>('view-world-select');
  private readonly viewGame = getEl<HTMLElement>('view-game');
  private readonly phaserContainer = getEl<HTMLElement>('phaser-container');

  // KQ-ARCADE-002 3-Zone Battle HUD References
  private readonly hudLeft = getEl<HTMLElement>('hud-left');
  private readonly hudHearts = getEl<HTMLElement>('hud-hearts');
  private readonly hudHpText = getEl<HTMLElement>('hud-hp-text');
  private readonly hudHpTrack = getEl<HTMLElement>('hud-hp-track');
  private readonly hudHpBarFill = getEl<HTMLElement>('hud-hp-bar-fill');
  private readonly hudHpBarTrail = getEl<HTMLElement>('hud-hp-bar-trail');
  private readonly hudSpellCells = getEl<HTMLElement>('hud-spell-cells');
  private readonly hudSpellReadyPill = getEl<HTMLElement>('hud-spell-ready-pill');
  private readonly hudRoundCode = getEl<HTMLElement>('hud-round-code');
  private readonly hudRoundBanner = getEl<HTMLElement>('hud-round-banner');
  private readonly hudStageName = getEl<HTMLElement>('hud-stage-name');
  private readonly hudProgress = getEl<HTMLElement>('hud-progress');
  private readonly hudSealBarFill = getEl<HTMLElement>('hud-seal-bar-fill');
  private readonly hudScrolls = getEl<HTMLElement>('hud-scrolls');
  private readonly hudScoreValue = getEl<HTMLElement>('hud-score-value');
  private readonly hudScoreDelta = getEl<HTMLElement>('hud-score-delta');
  private readonly hudComboWrap = getEl<HTMLElement>('hud-combo-wrap');
  private readonly hudComboValue = getEl<HTMLElement>('hud-combo-value');
  private readonly desktopKeyPill = getEl<HTMLElement>('desktop-key-pill');
  private readonly combatBattleBadge = getEl<HTMLElement>('combat-battle-badge');
  private readonly arcadeCallout = getEl<HTMLElement>('arcade-callout');
  private readonly arcadeCalloutMain = getEl<HTMLElement>('arcade-callout-main');
  private readonly arcadeCalloutSub = getEl<HTMLElement>('arcade-callout-sub');

  private readonly btnPause = getEl<HTMLButtonElement>('btn-pause');
  private readonly btnContinue = getEl<HTMLButtonElement>('btn-home-continue');

  // Adventure Overworld Map References
  private readonly mapNodesContainer = getEl<HTMLElement>('stage-map-nodes');
  private readonly mapPathsSvg = document.getElementById('overworld-paths') as SVGSVGElement | null;
  private readonly calloutStageNum = getEl<HTMLElement>('callout-stage-num');
  private readonly calloutMedal = getEl<HTMLElement>('callout-medal');
  private readonly calloutStageName = getEl<HTMLElement>('callout-stage-name');
  private readonly calloutChars = getEl<HTMLElement>('callout-chars');
  private readonly calloutModeDesc = getEl<HTMLElement>('callout-mode-desc');
  private readonly btnMapEnterStage = getEl<HTMLButtonElement>('btn-map-enter-stage');

  // Combat & Controls
  private readonly controlsBar = getEl<HTMLElement>('controls-bar');
  private readonly combatPanel = getEl<HTMLElement>('combat-panel');
  private readonly combatChar = getEl<HTMLElement>('combat-char');
  private readonly combatGhostTag = getEl<HTMLElement>('combat-ghost-tag');
  private readonly combatPrompt = getEl<HTMLElement>('combat-prompt');
  private readonly combatHintText = getEl<HTMLElement>('combat-hint-text');
  private readonly combatTimer = getEl<HTMLElement>('combat-timer');
  private readonly combatFeedback = getEl<HTMLElement>('combat-feedback');
  private readonly choiceGrid = getEl<HTMLElement>('choice-grid');
  private readonly btnCombatHint = getEl<HTMLButtonElement>('btn-combat-hint');
  private readonly btnCombatListen = getEl<HTMLButtonElement>('btn-combat-listen');

  private readonly bossCharge = getEl('boss-charge');
  private readonly bossChargeValue = getEl('boss-charge-value');
  private readonly bossChargeTrack = getEl('boss-charge-track');
  private bossChargePercent: number | null = null;
  private readonly srStatus = getEl<HTMLElement>('sr-status');
  private readonly toastBanner = getEl<HTMLElement>('toast-banner');

  private readonly dialogPause = getEl<HTMLDialogElement>('dialog-pause');
  private readonly dialogSettings = getEl<HTMLDialogElement>('dialog-settings');
  private readonly dialogCodex = getEl<HTMLDialogElement>('dialog-codex');
  private readonly dialogResult = getEl<HTMLDialogElement>('dialog-result');
  private readonly dialogGameOver = getEl<HTMLDialogElement>('dialog-gameover');
  private readonly dialogRanking = getEl<HTMLDialogElement>('dialog-ranking');

  public async boot(): Promise<void> {
    getEl('settings-build').textContent = `ver. ${__APP_BUILD__}`;
    this.bindEvents();
    this.installDebugHook();

    try {
      await this.i18n.load();
      this.content = await loadGameContent();
      if (this.bossWorld !== undefined) {
        this.previewStage = this.content.stagePack.worlds[this.bossWorld - 1]?.stages.at(-1);
      }
      try {
        const persisted = await this.storage.loadState();
        this.progress = persisted.progress;
        this.checkpoint = persisted.checkpoint;
        this.settings = persisted.settings;
      } catch {
        this.progress = createInitialProgress();
        this.checkpoint = null;
        this.settings = DEFAULT_SETTINGS;
      }

      // One playing tab per save: a second tab waits instead of overwriting the first one's progress.
      if (this.bossWorld === undefined) {
        const claim = await claimTab(this.storage.dbName, () => this.yieldToOtherTab());
        if (claim === 'busy') {
          this.storage.setReadOnly();
          this.i18n.setLanguage(this.launchLanguage ?? this.settings.language);
          this.showOtherTabNotice();
          return;
        }
      }

      // The language chosen in JLS wins at launch and is kept as the player's setting.
      if (this.launchLanguage) {
        this.updateSettings({ language: this.launchLanguage });
      } else {
        this.applySettingsToUi();
        this.translatePage();
      }
      this.showHome();
    } catch (err) {
      this.showError(err instanceof Error ? err.message : String(err));
    }
  }

  private showOtherTabNotice(): void {
    showOtherTabNotice(
      { title: this.i18n.t('tab.otherTitle'), body: this.i18n.t('tab.otherBody'), playHere: this.i18n.t('tab.playHere') },
      () => takeOverTab(this.storage.dbName),
    );
  }

  /** Another tab took over: stop writing, stop the game, and say so. */
  private yieldToOtherTab(): void {
    this.storage.setReadOnly();
    this.stopChallengeTimer();
    this.audio.stopBgm();
    this.activeStageScene?.setMovementFrozen(true);
    this.showOtherTabNotice();
  }

  private installDebugHook(): void {
    window.__KOTO_DEBUG__ = {
      getSnapshot: (): DebugSnapshot => ({
        state: this.state,
        stageId: this.session?.stage.id ?? null,
        hp: this.session?.getHp() ?? INITIAL_HP,
        score: this.session?.getScore() ?? 0,
        combo: this.session?.getCombo() ?? 0,
        visualCombo: this.visualCombo,
        spellSegments: this.spellGauge.segments,
        spellReady: this.spellGauge.ready,
        combatCameraActive: this.activeStageScene?.isCombatCameraActive() ?? false,
        cameraZoom: this.activeStageScene?.getCameraZoom() ?? 2,
        activeBgmTrack: this.audio.getCurrentBgmTrack(),
        recordedBgm: this.audio.isRecordedBgmPlaying(),
        solvedCount: this.session?.getSolvedCount() ?? 0,
        totalEncounters: this.session?.getTotalEncounters() ?? 0,
        playerX: this.activeStageScene?.getPlayerPosition().x ?? 0,
        autoWalkToGoal: this.activeStageScene?.isAutoWalkingToGoal() ?? false,
        hero: this.activeStageScene?.getHeroMotion() ?? null,
        items: this.activeStageScene?.getItems() ?? [],
        endingPlaying: this.endingPlaying,
        badges: this.activeStageScene?.getBadges() ?? [],
        activeQuestion: this.session?.getActiveQuestion() ?? null,
      }),
    };
  }

  private bindEvents(): void {
    getEl<HTMLButtonElement>('btn-reload').addEventListener('click', () => {
      window.location.reload();
    });

    getEl<HTMLButtonElement>('btn-brand-home').addEventListener('click', () => {
      if (this.state === 'PLAYING' || this.state === 'ENCOUNTER') {
        this.openPause();
      } else {
        this.showHome();
      }
    });

    this.bindLanguageButtons();

    getEl<HTMLButtonElement>('btn-open-settings').addEventListener('click', () => {
      // Opened during play: pause first, so nothing happens behind the menu.
      this.openPause();
      if (this.dialogPause.open) {
        this.dialogPause.close();
        this.resumeAfterSettings = true;
      }
      this.openSettings();
    });

    this.btnPause.addEventListener('click', () => {
      this.openPause();
    });

    // Home buttons
    getEl<HTMLButtonElement>('btn-home-start').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playMenuSelect();
      const stages = this.getStages();
      const stage = this.previewStage ?? stages.find(
        (entry) => this.isStageUnlocked(entry) && !this.progress.stageRecords[entry.id]?.cleared,
      ) ?? stages[0];
      if (stage) this.startAfterRanking(() => this.startStage(stage, false));
    });

    this.btnContinue.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playMenuSelect();
      if (this.checkpoint) {
        const st = this.getStageById(this.checkpoint.stageId);
        if (st) {
          this.startAfterRanking(() => this.startStage(st, true));
        }
      }
    });

    getEl<HTMLButtonElement>('btn-home-stages').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playMenuSelect();
      this.showWorldSelect();
    });

    getEl<HTMLButtonElement>('btn-home-codex').addEventListener('click', () => {
      this.audio.unlock();
      this.audio.playMenuSelect();
      this.openCodex();
    });

    // Overworld Map actions
    getEl<HTMLButtonElement>('btn-world-back').addEventListener('click', () => {
      this.showHome();
    });

    this.btnMapEnterStage.addEventListener('click', () => {
      this.audio.unlock();
      const stage = this.getStageById(this.selectedMapStageId);
      if (stage && this.isStageUnlocked(stage)) {
        this.startStage(stage, false);
      }
    });

    getEl<HTMLSelectElement>('world-picker').addEventListener('change', (event) => {
      const world = this.content?.stagePack.worlds.find(
        (entry) => entry.id === (event.target as HTMLSelectElement).value,
      );
      const first = world?.stages.find((stage) =>
        this.isStageUnlocked(stage) && !this.progress.stageRecords[stage.id]?.cleared,
      ) ?? world?.stages[0];
      if (!first) return;
      this.selectedMapStageId = first.id;
      this.renderOverworldMap();
    });

    const modeRadios = document.querySelectorAll<HTMLInputElement>('input[name="play-mode"]');
    modeRadios.forEach((radio) => {
      radio.addEventListener('change', () => {
        if (radio.checked) {
          this.updateSettings({ playMode: radio.value as PlayMode });
          this.renderMapCallout();
        }
      });
    });

    // Combat controls
    this.btnCombatListen.addEventListener('click', () => {
      const q = this.session?.getActiveQuestion();
      if (q) {
        this.speakQuestion(q);
      }
    });

    this.btnCombatHint.addEventListener('click', () => {
      this.useHint();
    });

    // Touch controls
    this.bindHoldButton('btn-touch-left', (pressed) => {
      this.activeStageScene?.setVirtualInput({ left: pressed });
    });
    this.bindHoldButton('btn-touch-right', (pressed) => {
      this.activeStageScene?.setVirtualInput({ right: pressed });
    });
    this.bindHoldButton('btn-touch-jump', (pressed) => {
      this.activeStageScene?.setVirtualInput({ jump: pressed });
    });

    // Pause dialog
    getEl<HTMLButtonElement>('btn-pause-resume').addEventListener('click', () => {
      this.resumeFromPause();
    });
    getEl<HTMLButtonElement>('btn-pause-settings').addEventListener('click', () => {
      this.dialogPause.close();
      this.openSettings();
    });
    getEl<HTMLButtonElement>('btn-pause-retry').addEventListener('click', () => {
      this.dialogPause.close();
      if (this.session) {
        this.startStage(this.session.stage, false);
      }
    });
    getEl<HTMLButtonElement>('btn-pause-save-quit').addEventListener('click', () => {
      void this.saveAndQuit();
    });
    getEl<HTMLButtonElement>('btn-pause-home').addEventListener('click', () => {
      this.dialogPause.close();
      this.exitToHome();
    });
    this.dialogPause.addEventListener('close', () => {
      this.dialogPause.returnValue = '';
      if (this.state === 'PAUSED' && !this.dialogSettings.open) {
        this.resumeFromPause();
      }
    });

    // Settings dialog
    getEl<HTMLInputElement>('range-bgm').addEventListener('input', (e) => {
      const pct = Number((e.target as HTMLInputElement).value);
      getEl<HTMLOutputElement>('val-bgm').textContent = `${pct}%`;
      this.updateSettings({ bgmVolume: pct / 100 });
    });
    getEl<HTMLInputElement>('range-sfx').addEventListener('input', (e) => {
      const pct = Number((e.target as HTMLInputElement).value);
      getEl<HTMLOutputElement>('val-sfx').textContent = `${pct}%`;
      this.updateSettings({ sfxVolume: pct / 100 });
    });
    // Play a sample when a volume is set, so it can be judged by ear (the BGM is already playing).
    getEl<HTMLInputElement>('range-sfx').addEventListener('change', () => this.audio.playMenuSelect());
    getEl<HTMLInputElement>('range-voice').addEventListener('change', () => this.audio.speakJapanese('あおい'));
    getEl<HTMLInputElement>('range-voice').addEventListener('input', (e) => {
      const pct = Number((e.target as HTMLInputElement).value);
      getEl<HTMLOutputElement>('val-voice').textContent = `${pct}%`;
      this.updateSettings({ voiceVolume: pct / 100 });
    });
    getEl<HTMLInputElement>('check-reduced-motion').addEventListener('change', (e) => {
      const checked = (e.target as HTMLInputElement).checked;
      this.updateSettings({ reducedMotion: checked });
    });
    getEl<HTMLInputElement>('check-touch-controls').addEventListener('change', (e) => {
      const checked = (e.target as HTMLInputElement).checked;
      this.updateSettings({ showTouchControls: checked });
    });
    window.addEventListener('resize', () => {
      this.syncTouchUiVisibility();
    });
    getEl<HTMLButtonElement>('btn-settings-close').addEventListener('click', () => {
      this.dialogSettings.close();
    });
    this.dialogSettings.addEventListener('close', () => {
      this.dialogSettings.returnValue = '';
      if (this.resumeAfterSettings) {
        this.resumeAfterSettings = false;
        this.resumeFromPause();
      } else if (this.state === 'PAUSED') {
        this.audio.stopBgm();
        this.dialogPause.showModal();
      }
    });

    // Codex dialog
    getEl<HTMLButtonElement>('btn-codex-close').addEventListener('click', () => {
      this.dialogCodex.close();
    });
    this.dialogCodex.addEventListener('close', () => {
      this.dialogCodex.returnValue = '';
    });

    // Result dialog
    getEl<HTMLButtonElement>('btn-result-next').addEventListener('click', () => {
      const stage = this.session && this.getNextStage(this.session.stage);
      if (!stage || !this.isStageUnlocked(stage)) return;
      this.dialogResult.close();
      this.startStage(stage, false);
    });
    getEl<HTMLButtonElement>('btn-result-retry').addEventListener('click', () => {
      this.dialogResult.close();
      if (this.session) {
        this.startStage(this.session.stage, false);
      }
    });
    getEl<HTMLButtonElement>('btn-result-stages').addEventListener('click', () => {
      this.dialogResult.close();
      this.teardownGame();
      this.showWorldSelect();
    });
    getEl<HTMLButtonElement>('btn-result-settings').addEventListener('click', () => {
      this.openSettings();
    });
    getEl<HTMLButtonElement>('btn-result-home').addEventListener('click', () => {
      this.dialogResult.close();
      this.exitToHome();
    });
    this.dialogResult.addEventListener('close', () => {
      this.dialogResult.returnValue = '';
    });

    // Game Over dialog
    getEl<HTMLButtonElement>('btn-gameover-retry').addEventListener('click', () => {
      this.dialogGameOver.close();
      if (this.session) {
        this.startStage(this.session.stage, false);
      }
    });
    getEl<HTMLButtonElement>('btn-gameover-home').addEventListener('click', () => {
      this.dialogGameOver.close();
      this.exitToHome();
    });
    this.dialogGameOver.addEventListener('close', () => {
      this.dialogGameOver.returnValue = '';
    });

    for (const dialog of [
      this.dialogPause,
      this.dialogSettings,
      this.dialogCodex,
      this.dialogResult,
      this.dialogGameOver,
      this.dialogRanking,
    ]) {
      enableDialogKeys(dialog);
    }

    // Browsers allow sound only after the first click or key press.
    const unlockAudio = (): void => this.audio.unlock();
    window.addEventListener('pointerdown', unlockAudio, { passive: true, capture: true });
    window.addEventListener('keydown', unlockAudio, { passive: true, capture: true });

    // Keyboard shortcuts (ArrowLeft/Right + Space/Enter, 1-4 choices, H hint, R replay audio, Esc pause)
    window.addEventListener('keydown', (e) => {
      if (this.anyDialogOpen()) return;
      if (e.target instanceof HTMLElement && e.target.closest('#language-menu')) return;

      if (e.key === 'Escape' && (this.state === 'PLAYING' || this.state === 'ENCOUNTER')) {
        e.preventDefault();
        this.openPause();
        return;
      }

      if (this.state === 'ENCOUNTER' && !this.answerBusy) {
        const lower = e.key.toLowerCase();
        const elapsedSinceEnter = performance.now() - this.encounterEnteredAtMs;

        if (e.key === 'ArrowLeft' || lower === 'a') {
          e.preventDefault();
          if (e.repeat && elapsedSinceEnter < 240) return;
          this.moveChoiceSelection(-1);
          return;
        }
        if (e.key === 'ArrowRight' || lower === 'd') {
          e.preventDefault();
          if (e.repeat && elapsedSinceEnter < 240) return;
          this.moveChoiceSelection(1);
          return;
        }
        if (e.key === ' ' || e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          if (e.repeat || elapsedSinceEnter < 180) return;
          const q = this.session?.getActiveQuestion();
          const choice = q?.choices[this.selectedChoiceIndex];
          if (q && choice) {
            void this.submitChoice(q.questionId, choice.id, false);
          }
          return;
        }

        const idx = ['1', '2', '3', '4'].indexOf(e.key);
        if (idx !== -1) {
          e.preventDefault();
          this.selectedChoiceIndex = idx;
          this.updateChoiceSelectionUi();
          const q = this.session?.getActiveQuestion();
          const choice = q?.choices[idx];
          if (q && choice) {
            void this.submitChoice(q.questionId, choice.id, false);
          }
        } else if (lower === 'h') {
          e.preventDefault();
          this.useHint();
        } else if (lower === 'r') {
          e.preventDefault();
          const q = this.session?.getActiveQuestion();
          if (q) {
            this.speakQuestion(q);
          }
        }
      }
    });

    // Auto-pause on tab hidden (docs/spec/game-design.md)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && (this.state === 'PLAYING' || this.state === 'ENCOUNTER')) {
        this.openPause();
      }
      this.audio.setPageHidden(document.hidden);
    });
  }

  private bindHoldButton(id: string, onChange: (pressed: boolean) => void): void {
    const btn = getEl<HTMLButtonElement>(id);
    const press = (e: Event): void => {
      e.preventDefault();
      this.audio.unlock();
      btn.dataset['active'] = 'true';
      onChange(true);
    };
    const release = (): void => {
      delete btn.dataset['active'];
      onChange(false);
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  }

  private anyDialogOpen(): boolean {
    return (
      this.dialogPause.open ||
      this.dialogSettings.open ||
      this.dialogCodex.open ||
      this.dialogResult.open ||
      this.dialogGameOver.open ||
      this.dialogRanking.open
    );
  }

  private getStageById(stageId: string): StageConfig | null {
    if (!this.content) return null;
    for (const w of this.content.stagePack.worlds) {
      const found = w.stages.find((s) => s.id === stageId);
      if (found) return found;
    }
    return null;
  }

  private getStages(): readonly StageConfig[] {
    return this.content?.stagePack.worlds.flatMap((world) => world.stages) ?? [];
  }

  private getWorld(stageId: string): WorldConfig | undefined {
    return this.content?.stagePack.worlds.find((world) =>
      world.stages.some((stage) => stage.id === stageId),
    );
  }

  private getStageCode(stage: StageConfig): string {
    const world = this.getWorld(stage.id);
    const index = world?.stages.findIndex((entry) => entry.id === stage.id) ?? 0;
    return `${world?.id.slice('world-'.length) ?? '1'}-${index + 1}`;
  }

  private getStageName(stage: StageConfig): string {
    return this.i18n.t(stage.nameKey, { stage: this.getStageCode(stage) });
  }

  private getNextStage(stage: StageConfig): StageConfig | undefined {
    const stages = this.getStages();
    return stages[stages.findIndex((entry) => entry.id === stage.id) + 1];
  }

  private isStageUnlocked(stage: StageConfig): boolean {
    if (!stage.playable) return false;
    if (this.previewStage?.id === stage.id) return true;
    const stages = this.getStages();
    const index = stages.findIndex((entry) => entry.id === stage.id);
    return index === 0 || Boolean(this.progress.stageRecords[stages[index - 1]?.id ?? '']?.cleared);
  }

  private bindLanguageButtons(): void {
    const menu = getEl<HTMLDetailsElement>('language-menu');
    for (const groupId of ['language-quick', 'language-settings']) {
      const group = getEl(groupId);
      for (const [lang, name] of Object.entries(UI_LANGUAGES)) {
        if (!isUiLanguage(lang)) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'language-flag';
        button.dataset['language'] = lang;
        button.lang = lang;
        button.setAttribute('aria-label', name);
        button.title = name;
        const flag = document.createElement('img');
        flag.src = `./assets/flags/${lang}.svg`;
        flag.width = 28;
        flag.height = 19;
        flag.alt = '';
        button.appendChild(flag);
        button.addEventListener('click', () => {
          this.updateSettings({ language: lang });
          if (groupId === 'language-quick') {
            menu.open = false;
            menu.querySelector('summary')?.focus();
          }
        });
        group.appendChild(button);
      }
    }
    menu.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary')?.focus();
      }
    });
    document.addEventListener('pointerdown', (event) => {
      if (event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    });
  }

  private updateSettings(partial: Partial<UserSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this.applySettingsToUi();
    this.translatePage();
    void this.storage.saveSettings(this.settings).catch(() => undefined);
  }

  private applySettingsToUi(): void {
    this.i18n.setLanguage(this.settings.language);
    this.audio.applySettings(this.settings);
    document.documentElement.dataset['reducedMotion'] = String(this.settings.reducedMotion);
    this.activeStageScene?.setReducedMotion(this.settings.reducedMotion);

    getEl<HTMLImageElement>('language-current-flag').src = `./assets/flags/${this.settings.language}.svg`;
    document.querySelectorAll<HTMLButtonElement>('.language-flag').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset['language'] === this.settings.language));
    });
    const bgmPct = Math.round(this.settings.bgmVolume * 100);
    const sfxPct = Math.round(this.settings.sfxVolume * 100);
    const voicePct = Math.round(this.settings.voiceVolume * 100);
    getEl<HTMLInputElement>('range-bgm').value = String(bgmPct);
    getEl<HTMLOutputElement>('val-bgm').textContent = `${bgmPct}%`;
    getEl<HTMLInputElement>('range-sfx').value = String(sfxPct);
    getEl<HTMLOutputElement>('val-sfx').textContent = `${sfxPct}%`;
    getEl<HTMLInputElement>('range-voice').value = String(voicePct);
    getEl<HTMLOutputElement>('val-voice').textContent = `${voicePct}%`;
    getEl<HTMLInputElement>('check-reduced-motion').checked = this.settings.reducedMotion;
    getEl<HTMLInputElement>('check-touch-controls').checked = Boolean(this.settings.showTouchControls);
    this.syncTouchUiVisibility();

    const radio = document.querySelector<HTMLInputElement>(
      `input[name="play-mode"][value="${this.settings.playMode}"]`,
    );
    if (radio) radio.checked = true;
  }

  private syncTouchUiVisibility(): void {
    const isCoarsePointer =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)').matches
        : false;
    const hasTouchPoints = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const show = shouldShowTouchControls({
      isCoarsePointer,
      hasTouchPoints,
      viewportWidth,
      forceShowInSettings: Boolean(this.settings.showTouchControls),
    });
    document.body.dataset['touchUi'] = String(show);
  }

  private translatePage(): void {
    document.title = this.i18n.t('app.title');
    document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
      const key = el.dataset['i18n'];
      if (key) {
        el.textContent = el.id === 'btn-home-start' && this.previewStage
          ? this.i18n.t('preview.bossStart')
          : this.i18n.t(key);
      }
    });
    document.querySelectorAll<HTMLElement>('[data-i18n-label]').forEach((el) => {
      const key = el.dataset['i18nLabel'];
      if (key) el.setAttribute('aria-label', this.i18n.t(key));
    });
    if (this.state === 'HOME') {
      this.updateHomeProgressPill();
    }
    if (this.state === 'WORLD_SELECT') {
      this.renderOverworldMap();
    }
    if (this.session) {
      this.updateHud();
      const q = this.session.getActiveQuestion();
      if (q && (this.state === 'ENCOUNTER' || (this.state === 'PAUSED' && this.stateBeforePause === 'ENCOUNTER'))) {
        this.combatPrompt.textContent = this.i18n.t(q.promptKey);
        this.btnCombatHint.textContent = this.i18n.t(this.session.isHintUsed() ? 'combat.hintUsed' : 'combat.hint');
        if (this.session.isHintUsed()) {
          this.combatHintText.textContent = this.i18n.t(q.hintKey, { surface: q.surface, romaji: q.romaji });
        }
      }
    }
  }

  private showError(message: string): void {
    this.hideAllViews();
    this.errorMessage.textContent = message;
    this.viewError.hidden = false;
  }

  private hideAllViews(): void {
    this.viewError.hidden = true;
    this.viewHome.hidden = true;
    this.viewWorld.hidden = true;
    this.viewGame.hidden = true;
    this.btnPause.hidden = true;
  }

  private showHome(): void {
    this.stopChallengeTimer();
    this.audio.startBgm('home');
    this.teardownGame();
    this.state = 'HOME';
    this.hideAllViews();
    this.btnContinue.hidden = this.checkpoint === null;
    this.updateHomeProgressPill();
    this.viewHome.hidden = false;
  }

  private updateHomeProgressPill(): void {
    const seen = Object.keys(this.progress.masteryByItem).length;
    const best = Math.max(0, ...Object.values(this.progress.stageRecords).map((record) => record.bestScore));
    if (seen > 0 || best > 0) {
      this.homeProgressPill.textContent = this.i18n.t('home.masterySummary', { seen, best, total: this.content?.itemMap.size ?? 0 });
      this.homeProgressPill.hidden = false;
    } else {
      this.homeProgressPill.hidden = true;
    }
  }

  private showWorldSelect(): void {
    this.stopChallengeTimer();
    this.audio.startBgm('home');
    this.state = 'WORLD_SELECT';
    this.hideAllViews();
    this.renderOverworldMap();
    this.viewWorld.hidden = false;
  }

  /**
   * Priority 4: Renders interactive adventure nodes and winding SVG trail on world1-map.jpg
   */
  private renderOverworldMap(): void {
    if (!this.content) return;
    const world = this.getWorld(this.selectedMapStageId) ?? this.content.stagePack.worlds[0];
    if (!world) return;

    const picker = getEl<HTMLSelectElement>('world-picker');
    picker.replaceChildren(...this.content.stagePack.worlds.map((entry) => {
      const option = document.createElement('option');
      option.value = entry.id;
      option.textContent = this.i18n.t(entry.nameKey);
      return option;
    }));
    picker.value = world.id;
    getEl('world-current-title').textContent = this.i18n.t(world.nameKey);
    getEl('world-current-subtitle').textContent = this.i18n.t(world.subtitleKey);
    getEl('world-map-scroll').textContent = this.i18n.t(world.nameKey);
    const map = getEl('overworld-canvas');
    const worldNumMatch = /^world-(\d+)$/.exec(world.id);
    const worldNum = Math.max(1, Math.min(7, worldNumMatch ? Number(worldNumMatch[1]) : 1));
    const mapImg = map.querySelector<HTMLImageElement>('.overworld-img');
    if (mapImg) {
      mapImg.src = `./assets/art/maps/world0${worldNum}-map.webp`;
      mapImg.alt = this.i18n.t(world.nameKey);
    }
    map.style.setProperty('--world-map-tint', 'transparent');
    this.mapNodesContainer.innerHTML = '';

    // Draw winding dashed golden adventure path connecting nodes 1-1 -> 1-10
    if (this.mapPathsSvg) {
      const points = world.stages
        .map((s) => s.mapPos)
        .filter((p): p is { readonly x: number; readonly y: number } => p !== undefined);

      if (points.length >= 2) {
        let d = `M ${points[0]!.x} ${points[0]!.y}`;
        for (let i = 1; i < points.length; i += 1) {
          const prev = points[i - 1]!;
          const curr = points[i]!;
          const midX = (prev.x + curr.x) / 2;
          const midY = (prev.y + curr.y) / 2 - 2.2;
          d += ` Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${curr.x} ${curr.y}`;
        }
        this.mapPathsSvg.innerHTML = `
          <path d="${d}" fill="none" stroke="rgba(31,36,48,0.55)" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2.4 2" />
          <path d="${d}" fill="none" stroke="#f2d79a" stroke-width="0.75" stroke-linecap="round" stroke-dasharray="2.4 2" />
        `;
      }
    }

    for (const stage of world.stages) {
      const pos = stage.mapPos ?? { x: 10 + stage.stageNumber * 8, y: 50 };
      const record = this.progress.stageRecords[stage.id];
      const unlocked = this.isStageUnlocked(stage);
      const isSelected = stage.id === this.selectedMapStageId;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'listitem');
      btn.dataset['stageId'] = stage.id;
      btn.style.left = `${pos.x}%`;
      btn.style.top = `${pos.y}%`;

      const classes = ['map-node'];
      if (unlocked) classes.push('map-node--playable');
      else classes.push('map-node--locked');
      if (stage.isBossStage) classes.push('map-node--boss');
      if (isSelected) classes.push('map-node--selected');
      btn.className = classes.join(' ');

      btn.setAttribute(
        'aria-label',
        `${this.getStageName(stage)} (${unlocked ? this.i18n.t('stage.playable') : this.i18n.t('stage.locked')})`,
      );
      btn.setAttribute('aria-current', isSelected ? 'true' : 'false');

      btn.textContent = stage.isBossStage ? `★${this.getStageCode(stage)}` : this.getStageCode(stage);

      if (isSelected) {
        const pointer = document.createElement('span');
        pointer.className = 'map-node__pointer';
        pointer.setAttribute('aria-hidden', 'true');
        pointer.textContent = '▼';
        btn.appendChild(pointer);
      }

      if (record?.cleared) {
        const star = document.createElement('span');
        star.className = 'map-node__star';
        star.setAttribute('aria-hidden', 'true');
        star.textContent = '★';
        btn.appendChild(star);
      }

      btn.addEventListener('click', () => {
        this.selectedMapStageId = stage.id;
        this.renderOverworldMap();
      });

      this.mapNodesContainer.appendChild(btn);
    }

    this.renderMapCallout();
  }

  private renderMapCallout(): void {
    const stage = this.getStageById(this.selectedMapStageId) ?? this.getStageById('stage-1-1');
    if (!stage) return;

    const record = this.progress.stageRecords[stage.id];
    this.calloutStageNum.textContent = `STAGE ${this.getStageCode(stage)}${stage.isBossStage ? ` · ${this.i18n.t('stage.boss')}` : ''}`;
    this.calloutStageName.textContent = this.getStageName(stage);

    if (record?.bestMedal) {
      this.calloutMedal.hidden = false;
      this.calloutMedal.textContent =
        record.bestMedal === 'gold'
          ? `★ GOLD (${record.bestScore})`
          : record.bestMedal === 'silver'
            ? `★ SILVER (${record.bestScore})`
            : `★ BRONZE (${record.bestScore})`;
    } else {
      this.calloutMedal.hidden = true;
    }

    this.calloutChars.innerHTML = '';
    for (const ch of stage.charactersPreview) {
      const sp = document.createElement('span');
      sp.textContent = ch;
      this.calloutChars.appendChild(sp);
    }

    this.calloutModeDesc.textContent = this.i18n.t(`mode.${this.settings.playMode}.desc`, {
      sec: computeDifficulty(this.progress.stageRecords).answerTimeSec,
    });
    const unlocked = this.isStageUnlocked(stage);
    this.btnMapEnterStage.disabled = !unlocked;
    this.btnMapEnterStage.textContent = unlocked
      ? this.i18n.t('nav.playStage')
      : this.i18n.t('stage.locked');
  }

  /** The TOP 3 popup shown when the adventure starts; Escape goes back to the home screen. */
  private startAfterRanking(start: () => void): void {
    if (this.bossWorld !== undefined) {
      start();
      return;
    }
    const rows = getEl('ranking-rows');
    const note = getEl('ranking-note');
    const go = getEl<HTMLButtonElement>('btn-ranking-go');
    const render = (ranking: RankingState): void => renderRanking(rows, note, ranking, this.i18n);
    go.onclick = () => {
      this.dialogRanking.close();
      start();
    };
    render(this.jlsTicket ? 'loading' : 'offline');
    this.dialogRanking.showModal();
    go.focus();
    if (this.jlsTicket) {
      void syncRanking(this.jlsTicket, getTotalScore(this.progress)).then((ranking) => render(ranking ?? 'offline'));
    }
  }

  private openSettings(): void {
    if (this.state === 'PAUSED') this.audio.startBgm();
    if (!this.dialogSettings.open) {
      this.dialogSettings.showModal();
    }
  }

  private openCodex(): void {
    if (!this.content) return;
    const list = getEl<HTMLUListElement>('codex-list');
    const wordsList = getEl<HTMLUListElement>('codex-words');
    list.innerHTML = '';
    wordsList.innerHTML = '';

    for (const item of this.content.contentPack.items) {
      const m = this.progress.masteryByItem[item.id];
      const li = document.createElement('li');
      li.className = 'codex-item';

      const head = document.createElement('div');
      head.className = 'codex-item__head';

      const ch = document.createElement('span');
      ch.className = 'codex-item__char';
      ch.lang = 'ja';
      ch.textContent = item.surface;

      const rom = document.createElement('span');
      rom.className = 'codex-item__romaji';
      rom.textContent = item.romaji;

      head.append(ch, rom);

      const pron = document.createElement('div');
      pron.className = 'codex-item__meta';
      pron.textContent = this.i18n.t(item.meaningKey, { surface: item.surface, romaji: item.romaji });

      const stats = document.createElement('div');
      stats.className = 'codex-item__meta';
      stats.textContent = m
        ? `${this.i18n.t('codex.box', { box: m.box })} · ${this.i18n.t('codex.accuracy', { pct: getItemAccuracyPercent(m) })}`
        : this.i18n.t('codex.unseen');

      const speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'btn btn--ghost btn--small';
      speakBtn.textContent = this.i18n.t('combat.listen');
      speakBtn.addEventListener('click', () => this.audio.speakJapanese(item.kana, item.audio, item.speech));

      li.append(head, pron, stats, speakBtn);
      list.appendChild(li);
    }

    for (const word of this.content.contentPack.words) {
      const li = document.createElement('li');
      li.className = 'codex-word';
      const strong = document.createElement('strong');
      strong.lang = 'ja';
      strong.textContent = `${word.surface} (${word.romaji})`;
      const mean = document.createElement('span');
      mean.className = 'codex-item__meta';
      mean.textContent = this.i18n.t(word.meaningKey);
      const wordSpeakBtn = document.createElement('button');
      wordSpeakBtn.type = 'button';
      wordSpeakBtn.className = 'btn btn--ghost btn--small';
      wordSpeakBtn.textContent = `🔊 ${this.i18n.t('combat.listen')}`;
      wordSpeakBtn.addEventListener('click', () => this.audio.speakJapanese(word.surface, null, word.speech));
      li.append(strong, mean, wordSpeakBtn);
      wordsList.appendChild(li);
    }

    this.dialogCodex.showModal();
  }

  private startStage(stage: StageConfig, useCheckpoint: boolean): void {
    if (!this.content || !this.isStageUnlocked(stage)) return;
    this.selectedMapStageId = stage.id;
    this.stopChallengeTimer();
    this.teardownGame();

    this.masteryBoxBeforeStage.clear();
    for (const item of this.content.contentPack.items) {
      this.masteryBoxBeforeStage.set(item.id, this.progress.masteryByItem[item.id]?.box ?? 0);
    }

    const cp = useCheckpoint && this.checkpoint?.stageId === stage.id ? this.checkpoint : undefined;
    const nowUtcIso = new Date().toISOString();
    const seed = cp?.seed ?? ((Date.now() ^ 0x5f3759df) >>> 0);

    this.stageDifficulty = computeDifficulty(this.progress.stageRecords);
    const sessionOptions = {
      closeDistractors: this.stageDifficulty.closeDistractors,
      stage,
      itemMap: this.content.itemMap,
      progress: this.progress,
      playMode: cp?.playMode ?? this.settings.playMode,
      seed,
      nowUtcIso,
    };
    let session = new StageSession({ ...sessionOptions, ...(cp ? { checkpoint: cp } : {}) });
    const boss = this.previewStage?.id === stage.id && !cp
      ? stage.encounters?.find((encounter) => encounter.bossRound === 1)
      : undefined;
    const bossSpawn = boss ? { x: boss.x - 150, y: 380 } : undefined;
    if (bossSpawn) {
      const checkpoint = session.createCheckpointSnapshot({
        playerX: bossSpawn.x,
        playerY: bossSpawn.y,
        checkpointX: bossSpawn.x,
        checkpointY: bossSpawn.y,
        nowUtcIso,
      });
      session = new StageSession({
        ...sessionOptions,
        checkpoint: {
          ...checkpoint,
          solvedEncounterIds: (stage.encounters ?? [])
            .filter((encounter) => !encounter.bossRound)
            .map((encounter) => encounter.id),
        },
      });
    }
    this.session = session;

    this.state = 'PLAYING';
    this.answerBusy = false;
    this.spellGauge = createInitialSpellGaugeState();
    this.visualCombo = 0;
    this.lastDisplayedScore = this.session.getScore();
    this.lastDisplayedHp = this.session.getHp();
    this.hideAllViews();
    this.viewGame.hidden = false;
    this.btnPause.hidden = false;
    this.controlsBar.hidden = false;
    this.combatPanel.hidden = true;
    this.syncTouchUiVisibility();

    // Auto-fade desktop key hint after 4.5s so painted Japanese meadow stays unobstructed (KQ-ARCADE-002 Section 4 #12)
    this.desktopKeyPill.classList.remove('desktop-key-pill--faded');
    if (this.keyHintFadeTimerId !== null) {
      window.clearTimeout(this.keyHintFadeTimerId);
    }
    this.keyHintFadeTimerId = window.setTimeout(() => {
      this.desktopKeyPill.classList.add('desktop-key-pill--faded');
      this.keyHintFadeTimerId = null;
    }, 4500);

    this.updateHud();
    const initialBossTrack =
      bossSpawn ||
      (cp?.activeQuestion &&
        stage.encounters?.some(
          (encounter) => encounter.id === cp.activeQuestion?.encounterId && encounter.bossRound !== undefined,
        ))
        ? resolveBossBgmTrack(stage)
        : null;
    this.audio.startBgm(initialBossTrack ?? resolveWorldBgmTrack(stage));

    const spawn = bossSpawn ?? stage.spawn ?? { x: 96, y: 380 };
    const initData = {
      // A guardian attacks faster as the difficulty rises.
      stage: stage.boss ? { ...stage, boss: { ...stage.boss, ...scaleBossAttack(stage.boss, this.stageDifficulty) } } : stage,
      spawnX: cp?.playerX ?? spawn.x,
      spawnY: cp?.playerY ?? spawn.y,
      checkpointX: cp?.checkpointX ?? spawn.x,
      checkpointY: cp?.checkpointY ?? spawn.y,
      reducedMotion: this.settings.reducedMotion,
      callbacks: {
        onBossCharge: (percent: number | null) => this.updateBossCharge(percent),
        onBossWarning: (art: string, windupMs: number) => {
          const bossTrack = resolveBossBgmTrack(stage);
          if (bossTrack) {
            this.audio.startBgm(bossTrack);
          }
          this.updateBossCharge(0);
          this.showArcadeCallout(this.i18n.t(`boss.${art}`), this.i18n.t('boss.warning'), 'boss', windupMs);
        },
        onBossWave: () => {
          this.showArcadeCallout('JUMP!', this.i18n.t('boss.jump'), 'boss', 560);
        },
        onBossImpact: (hit: boolean) => this.handleBossImpact(hit),
        onEncounterTriggered: (enc: EncounterPlacement, idx: number) => {
          this.handleEncounterTriggered(enc, idx);
        },
        onCollectiblePicked: (collectibleId: string, kind: CollectibleKind) => {
          if (this.session?.collectItem(collectibleId, kind)) {
            if (kind === 'treasure') {
              this.audio.playScroll();
              this.showToast(this.i18n.t('toast.treasureFound'));
            } else if (kind === 'scroll') {
              this.audio.playScroll();
              this.showToast(
                this.i18n.t('toast.scrollFound', {
                  found: this.session.getScrollsCollected(),
                  total: this.session.getTotalScrolls(),
                }),
              );
            } else {
              this.audio.playCoin();
            }
            this.updateHud();
          }
        },
        onCheckpointActivated: () => {
          this.audio.playCoin();
          this.persistCurrentCheckpoint();
        },
        onPitRespawn: () => {
          this.showToast(this.i18n.t('toast.checkpointRestored'));
        },
        onGoalReached: () => {
          this.handleGoalReached();
        },
        onJumpSound: () => {
          this.audio.playJump();
        },
        onBounceSound: () => {
          this.audio.playBounce();
        },
        getSurfaceForEncounter: (_enc: EncounterPlacement, idx: number) => {
          const itemId = this.session?.getEncounterAssignedItemId(idx) ?? 'hiragana-a';
          const item = this.content?.itemMap.get(itemId);
          const isGhost = !_enc.bossRound && (this.session?.isPendingGhost(itemId) ?? false);
          return { surface: item?.surface ?? 'あ', isGhost };
        },
        isEncounterSolved: (encounterId: string) => {
          return this.session?.isEncounterSolved(encounterId) ?? false;
        },
        isCollectibleTaken: (collectibleId: string) => {
          return this.session?.isCollected(collectibleId) ?? false;
        },
      },
    };

    this.phaserGame = createPhaserGame(this.phaserContainer, initData, (scene) => {
      this.activeStageScene = scene;
      const restoredQ = this.session?.getActiveQuestion();
      if (restoredQ) {
        scene.setMovementFrozen(true);
        scene.refreshEncounterBadge(restoredQ.encounterId, restoredQ.surface, restoredQ.isGhost);
        this.enterEncounterUi(restoredQ);
      } else {
        this.audio.playRoundStart();
        this.showArcadeCallout(
          'ROUND START',
          this.getStageName(stage),
          'round',
          820,
        );
        if (this.session && this.session.getRemainingMandatoryCount() === 0) {
          scene.startAutoWalkToGoal();
        }
      }
    });
  }

  private showArcadeCallout(
    main: string,
    sub: string,
    tone: ArcadeCalloutTone,
    durationMs = 760,
  ): void {
    if (this.calloutTimerId !== null) {
      window.clearTimeout(this.calloutTimerId);
      this.calloutTimerId = null;
    }
    this.arcadeCalloutMain.textContent = main;
    this.arcadeCalloutSub.textContent = sub;
    this.arcadeCallout.dataset['tone'] = tone;
    this.arcadeCallout.classList.remove('arcade-callout--animate');
    this.arcadeCallout.hidden = false;
    void this.arcadeCallout.offsetWidth;
    this.arcadeCallout.classList.add('arcade-callout--animate');

    this.calloutTimerId = window.setTimeout(() => {
      this.arcadeCallout.hidden = true;
      this.calloutTimerId = null;
    }, durationMs);
  }

  private hideArcadeCallout(): void {
    if (this.calloutTimerId !== null) {
      window.clearTimeout(this.calloutTimerId);
      this.calloutTimerId = null;
    }
    this.arcadeCallout.hidden = true;
  }

  private teardownGame(): void {
    this.updateBossCharge(null);
    this.stopChallengeTimer();
    this.hideArcadeCallout();
    if (this.scoreDeltaTimerId !== null) {
      window.clearTimeout(this.scoreDeltaTimerId);
      this.scoreDeltaTimerId = null;
    }
    if (this.keyHintFadeTimerId !== null) {
      window.clearTimeout(this.keyHintFadeTimerId);
      this.keyHintFadeTimerId = null;
    }
    if (this.phaserGame) {
      this.phaserGame.destroy(true);
      this.phaserGame = null;
      this.activeStageScene = null;
    }
    this.phaserContainer.innerHTML = '';
  }

  private updateHud(): void {
    if (!this.session) return;
    const hp = this.session.getHp();
    const isPractice = this.session.playMode === 'practice';
    this.hudHearts.textContent = isPractice
      ? '∞'
      : '♥'.repeat(hp) + '♡'.repeat(Math.max(0, INITIAL_HP - hp));
    this.hudHpText.textContent = isPractice ? this.i18n.t('mode.practice') : `${hp}/${INITIAL_HP}`;

    const hpPct = isPractice ? 100 : Math.max(0, Math.min(100, (hp / INITIAL_HP) * 100));
    const hpTier = getHpTier(hp, INITIAL_HP, isPractice);
    this.hudHpBarFill.style.width = `${hpPct}%`;
    this.hudHpBarTrail.style.width = `${hpPct}%`;
    this.hudHpBarFill.dataset['hpState'] = hpTier;
    this.hudLeft.dataset['hpState'] = hpTier;

    if (!isPractice && hp < this.lastDisplayedHp) {
      this.hudHpTrack.classList.remove('arcade-hp-track--hit');
      void this.hudHpTrack.offsetWidth;
      this.hudHpTrack.classList.add('arcade-hp-track--hit');
    }
    this.lastDisplayedHp = hp;

    // 5-Segment SPELL Gauge (KQ-ARCADE-002 Section 9)
    const cells = this.hudSpellCells.querySelectorAll<HTMLElement>('.spell-cell');
    cells.forEach((cell, idx) => {
      const filled = idx < this.spellGauge.segments;
      cell.dataset['filled'] = String(filled);
      cell.dataset['ready'] = String(this.spellGauge.ready);
    });
    this.hudSpellCells.dataset['segments'] = String(this.spellGauge.segments);
    this.hudSpellCells.dataset['ready'] = String(this.spellGauge.ready);
    this.hudSpellReadyPill.hidden = !this.spellGauge.ready;

    // Center Stage Emblem (Hexagonal / Chamfered)
    this.hudRoundCode.textContent = this.getStageCode(this.session.stage);
    if (this.state === 'ENCOUNTER' || this.state === 'FEEDBACK') {
      const remaining = this.session.getRemainingMandatoryCount();
      this.hudRoundBanner.textContent = remaining === 1 ? 'FINAL WORD' : 'WORD BATTLE';
      this.hudRoundBanner.dataset['mode'] = remaining === 1 ? 'final' : 'battle';
    } else {
      this.hudRoundBanner.textContent = 'READ & STRIKE';
      this.hudRoundBanner.dataset['mode'] = 'explore';
    }

    const solved = this.session.getSolvedCount();
    const total = Math.max(1, this.session.getTotalEncounters());
    const fullStageName = this.getStageName(this.session.stage);
    this.hudStageName.textContent = fullStageName.replace(/^\d+-\d+\s*/, '');
    this.hudProgress.textContent = `${this.i18n.t('hud.progress')} ${solved}/${total}`;
    this.hudSealBarFill.style.width = `${Math.min(100, Math.round((solved / total) * 100))}%`;
    this.hudScrolls.textContent = `${this.i18n.t('hud.scrolls')} ${this.session.getScrollsCollected()}/${this.session.getTotalScrolls()}`;

    // Right-aligned 6-digit Arcade Score + floating delta pop (KQ-ARCADE-002 Section 11)
    const score = this.session.getScore();
    this.hudScoreValue.textContent = String(score).padStart(6, '0');
    this.hudScoreValue.dataset['score'] = String(score);
    if (score > this.lastDisplayedScore) {
      const diff = score - this.lastDisplayedScore;
      this.hudScoreDelta.textContent = `+${diff}`;
      this.hudScoreDelta.hidden = false;
      this.hudScoreValue.classList.remove('hud-score--pulse');
      void this.hudScoreValue.offsetWidth;
      this.hudScoreValue.classList.add('hud-score--pulse');
      if (this.scoreDeltaTimerId !== null) {
        window.clearTimeout(this.scoreDeltaTimerId);
      }
      this.scoreDeltaTimerId = window.setTimeout(() => {
        this.hudScoreDelta.hidden = true;
        this.scoreDeltaTimerId = null;
      }, 720);
    }
    this.lastDisplayedScore = score;

    // Floating Hero-Side COMBO Display (KQ-ARCADE-002 Section 10: consecutive hint-free first-attempt corrects)
    const comboTier = getComboTier(this.visualCombo);
    this.hudComboWrap.hidden = comboTier === 'none';
    this.hudComboWrap.dataset['tier'] = comboTier;
    this.hudComboValue.textContent = `x${this.visualCombo}`;
  }

  private updateBossCharge(percent: number | null): void {
    if (this.bossChargePercent === percent) return;
    this.bossChargePercent = percent;
    this.bossCharge.hidden = percent === null;
    if (percent === null) return;
    this.bossChargeValue.textContent = `${percent}%`;
    this.bossChargeTrack.setAttribute('aria-valuenow', String(percent));
    this.bossChargeTrack.style.setProperty('--boss-charge-progress', `${percent}%`);
  }

  private handleBossImpact(hit: boolean): boolean {
    if (!this.session || this.state !== 'PLAYING') return false;
    if (!hit) {
      this.showToast(this.i18n.t('boss.dodged'));
      return true;
    }
    if (!this.session.takeBossHit()) return true;
    this.visualCombo = 0;
    this.audio.playHpDamage();
    this.showToast(this.i18n.t('boss.hit'));
    this.updateHud();
    if (this.session.getHp() > 0) return true;

    this.audio.stopBgm();
    this.audio.playGameOver();
    this.state = 'GAME_OVER';
    this.checkpoint = null;
    this.btnContinue.hidden = true;
    void this.storage.saveCheckpoint(null).catch(() => undefined);
    this.dialogGameOver.showModal();
    return false;
  }

  private handleEncounterTriggered(encounter: EncounterPlacement, index: number): void {
    if (!this.session || this.state !== 'PLAYING') return;
    const question = this.session.startEncounter(encounter, index);
    this.activeStageScene?.refreshEncounterBadge(encounter.id, question.surface, question.isGhost);
    this.persistCurrentCheckpoint();
    this.enterEncounterUi(question);
  }

  private speakQuestion(question: Question): void {
    const item = this.content?.itemMap.get(question.itemId);
    this.audio.speakJapanese(item?.kana ?? question.surface, question.audio, item?.speech);
  }

  private enterEncounterUi(question: Question): void {
    this.state = 'ENCOUNTER';
    this.answerBusy = false;
    this.selectedChoiceIndex = 0;
    this.encounterEnteredAtMs = performance.now();
    this.controlsBar.hidden = true;
    this.combatPanel.hidden = false;

    this.combatChar.textContent = question.surface;
    this.combatChar.classList.toggle('combat-char--multiple', [...question.surface].length > 1);
    const context = getEl('combat-context');
    context.textContent = question.context ?? '';
    context.hidden = !question.context;
    this.combatGhostTag.hidden = !question.isGhost;
    this.combatBattleBadge.hidden = question.isGhost;
    const remaining = this.session?.getRemainingMandatoryCount() ?? 0;
    const bossRound = this.session?.stage.encounters?.find(
      (encounter) => encounter.id === question.encounterId,
    )?.bossRound;
    this.combatBattleBadge.textContent =
      bossRound ? `⚠ ${this.i18n.t('combat.bossRound', { round: bossRound })}` : remaining === 1 ? '🔥 FINAL WORD' : '⚡ WORD BATTLE';
    this.combatPrompt.textContent = this.i18n.t(question.promptKey);
    this.combatFeedback.hidden = true;
    this.combatFeedback.className = 'combat-feedback';

    if (bossRound && this.session) {
      const bossTrack = resolveBossBgmTrack(this.session.stage);
      if (bossTrack) {
        this.audio.startBgm(bossTrack);
      }
    }
    this.updateHud();
    if (question.isGhost) {
      this.showArcadeCallout(
        'MEMORY BATTLE',
        this.i18n.t('arcade.memory'),
        'memory',
        520,
      );
    } else if (bossRound === 1) {
      this.showArcadeCallout('BOSS WARNING', this.i18n.t('arcade.boss'), 'boss', 720);
    } else if (remaining === 1) {
      this.showArcadeCallout(
        'FINAL WORD',
        this.i18n.t('arcade.final'),
        'boss',
        580,
      );
    } else if ((this.session?.getSolvedCount() ?? 0) === 0) {
      this.showArcadeCallout(
        'WORD BATTLE',
        this.i18n.t('arcade.battle'),
        'battle',
        460,
      );
    }

    const hintActive = this.session?.isHintUsed() ?? false;
    this.combatHintText.hidden = !hintActive;
    if (hintActive) {
      this.combatHintText.textContent = this.i18n.t(question.hintKey, { surface: question.surface, romaji: question.romaji });
    }
    this.btnCombatHint.disabled = hintActive;
    this.btnCombatHint.textContent = hintActive
      ? this.i18n.t('combat.hintUsed')
      : this.i18n.t('combat.hint');

    this.renderChoiceButtons(question);
    this.startChallengeTimerIfNeeded();
    this.speakQuestion(question);
  }

  private renderChoiceButtons(question: Question): void {
    this.choiceGrid.innerHTML = '';
    question.choices.forEach((choice, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn';
      btn.dataset['choiceId'] = choice.id;
      btn.setAttribute('aria-label', `${idx + 1}: ${choice.label}`);

      const keyBadge = document.createElement('span');
      keyBadge.className = 'choice-btn__key';
      keyBadge.setAttribute('aria-hidden', 'true');
      keyBadge.textContent = String(idx + 1);

      const labelSpan = document.createElement('span');
      labelSpan.textContent = choice.label;

      btn.append(keyBadge, labelSpan);
      btn.addEventListener('mouseenter', () => {
        if (this.state === 'ENCOUNTER' && !this.answerBusy) {
          this.selectedChoiceIndex = idx;
          this.updateChoiceSelectionUi();
        }
      });
      btn.addEventListener('click', () => {
        this.selectedChoiceIndex = idx;
        this.updateChoiceSelectionUi();
        void this.submitChoice(question.questionId, choice.id, false);
      });

      this.choiceGrid.appendChild(btn);
    });
    this.updateChoiceSelectionUi();
  }

  private moveChoiceSelection(delta: number): void {
    const q = this.session?.getActiveQuestion();
    const count = q?.choices.length ?? 0;
    if (count === 0) return;
    this.selectedChoiceIndex = (this.selectedChoiceIndex + delta + count) % count;
    this.updateChoiceSelectionUi();
    this.audio.playCursorMove();
  }

  private updateChoiceSelectionUi(): void {
    const buttons = this.choiceGrid.querySelectorAll<HTMLButtonElement>('.choice-btn');
    buttons.forEach((btn, idx) => {
      const selected = idx === this.selectedChoiceIndex;
      btn.classList.toggle('choice-btn--selected', selected);
      if (selected) {
        btn.setAttribute('aria-current', 'true');
      } else {
        btn.removeAttribute('aria-current');
      }
    });
  }

  private useHint(): void {
    if (!this.session || this.state !== 'ENCOUNTER') return;
    const q = this.session.getActiveQuestion();
    if (!q) return;
    if (this.session.activateHint()) {
      this.combatHintText.textContent = this.i18n.t(q.hintKey, { surface: q.surface, romaji: q.romaji });
      this.combatHintText.hidden = false;
      this.btnCombatHint.disabled = true;
      this.btnCombatHint.textContent = this.i18n.t('combat.hintUsed');
      this.persistCurrentCheckpoint();
    }
  }

  private startChallengeTimerIfNeeded(): void {
    this.stopChallengeTimer();
    if (!this.session || this.session.playMode !== 'challenge') {
      this.combatTimer.hidden = true;
      return;
    }

    this.challengeRemainingMs = this.stageDifficulty.answerTimeSec * 1000;
    this.combatTimer.hidden = false;
    this.updateChallengeTimerText();
    this.resumeChallengeTimer();
  }

  private resumeChallengeTimer(): void {
    if (!this.session || this.session.playMode !== 'challenge' || this.state !== 'ENCOUNTER') return;
    this.stopChallengeTimer();
    this.challengeTimerId = window.setInterval(() => {
      if (this.state !== 'ENCOUNTER' || this.answerBusy) return;
      this.challengeRemainingMs = Math.max(0, this.challengeRemainingMs - 100);
      this.updateChallengeTimerText();
      if (this.challengeRemainingMs <= 0) {
        this.stopChallengeTimer();
        const q = this.session?.getActiveQuestion();
        if (q) {
          void this.submitChoice(q.questionId, null, true);
        }
      }
    }, 100);
  }

  private updateChallengeTimerText(): void {
    const sec = (this.challengeRemainingMs / 1000).toFixed(1);
    this.combatTimer.textContent = this.i18n.t('combat.timer', { sec });
  }

  private stopChallengeTimer(): void {
    if (this.challengeTimerId !== null) {
      window.clearInterval(this.challengeTimerId);
      this.challengeTimerId = null;
    }
  }

  private async submitChoice(
    questionId: string,
    choiceId: string | null,
    timedOut: boolean,
  ): Promise<void> {
    if (!this.session || this.state !== 'ENCOUNTER' || this.answerBusy) return;
    const question = this.session.getActiveQuestion();
    if (!question || question.questionId !== questionId) return;

    this.attemptSerial += 1;
    const attemptId = `att-${this.session.seed}-${this.attemptSerial}-${Date.now()}`;
    const now = new Date();
    const nowUtcIso = now.toISOString();

    const result = this.session.evaluateAnswer({
      questionId,
      choiceId,
      attemptId,
      nowMs: Date.now(),
      nowUtcIso,
      timedOut,
    });

    if (result.duplicate || result.locked) {
      return;
    }

    this.answerBusy = true;
    this.stopChallengeTimer();
    this.state = 'FEEDBACK';
    this.audio.playCommandConfirm();

    // Advance pure visual 5-segment SPELL gauge & first-try visual combo (never alters StageSession rules)
    const spellStep = advanceSpellGauge(this.spellGauge, {
      attemptId,
      isCorrect: result.isCorrect,
      isFirstAttempt: result.isFirstAttempt,
      hintUsed: result.hintUsed,
    });
    this.spellGauge = spellStep.nextState;
    if (result.isCorrect && result.isFirstAttempt && !result.hintUsed) {
      this.visualCombo += 1;
    } else if (!result.isCorrect) {
      this.visualCombo = 0;
    }

    if (result.attemptRecord) {
      const localDate = getLocalDateString(now);
      this.progress = applyAttemptToProgress(this.progress, result.attemptRecord, localDate);
      const mastery = this.progress.masteryByItem[result.itemId];
      const pos = this.activeStageScene?.getPlayerPosition() ?? {
        x: 96,
        y: 380,
        checkpointX: 96,
        checkpointY: 380,
      };
      const cp = result.isGameOver
        ? null
        : this.session.createCheckpointSnapshot({
            playerX: pos.x,
            playerY: pos.y,
            checkpointX: pos.checkpointX,
            checkpointY: pos.checkpointY,
            nowUtcIso,
          });
      this.checkpoint = cp;
      if (mastery) {
        await this.storage
          .commitAnswer({
            attempt: result.attemptRecord,
            mastery,
            checkpoint: cp,
          })
          .catch(() => undefined);
      }
    }

    this.updateHud();

    const buttons = this.choiceGrid.querySelectorAll<HTMLButtonElement>('.choice-btn');
    buttons.forEach((b) => {
      b.disabled = true;
      if (b.dataset['choiceId'] === choiceId) {
        b.classList.add(result.isCorrect ? 'choice-btn--correct' : 'choice-btn--wrong');
      }
    });

    const announcement = selectAnswerAnnouncement({
      isCorrect: result.isCorrect,
      timedOut: result.timedOut,
      isGhost: question.isGhost,
      isFirstAttempt: result.isFirstAttempt,
      hintUsed: result.hintUsed,
      comboAfter: this.visualCombo,
      comboBonus: result.comboBonus,
      castSpecialMagic: spellStep.castSpecialMagic,
      surface: result.surface,
      romaji: result.correctRomaji,
      pointsAwarded: result.pointsAwarded,
    }, (key, values) => this.i18n.t(key, values));

    if (result.isCorrect) {
      const encounter = this.session.stage.encounters?.find((e) => e.id === question.encounterId);
      const isGate = encounter?.kind === 'gate';
      const baseMsg =
        result.comboBonus > 0
          ? this.i18n.t('combat.correctCombo', {
              surface: result.surface,
              romaji: result.correctRomaji,
              points: result.pointsAwarded,
              bonus: result.comboBonus,
            })
          : this.i18n.t('combat.correct', {
              surface: result.surface,
              romaji: result.correctRomaji,
              points: result.pointsAwarded,
            });

      const linkedWord = this.content?.contentPack.words.find((w) => w.itemIds.includes(result.itemId));
      const wordSuffix = linkedWord
        ? ` — ${this.i18n.t('combat.wordLink', {
            word: linkedWord.surface,
            meaning: this.i18n.t(linkedWord.meaningKey),
          })}`
        : '';

      this.showCombatFeedback(`${baseMsg}${wordSuffix}`, true);
      this.showArcadeCallout(
        announcement.main,
        announcement.sub,
        announcement.tone,
        announcement.durationMs,
      );

      this.audio.playCorrect(result.comboAfter);
      if (spellStep.castSpecialMagic) {
        this.audio.playSpecialMagic();
      } else {
        this.audio.playMagic();
      }
      if (spellStep.justBecameReady) {
        window.setTimeout(() => this.audio.playSpellReady(), 220);
      }
      this.speakQuestion(question);

      if (isGate) {
        this.audio.playGateOpen();
      } else {
        window.setTimeout(() => this.audio.playDefeat(), 180);
      }

      this.activeStageScene?.playCorrectAnimation({
        encounterId: question.encounterId,
        surface: result.surface,
        romaji: result.correctRomaji,
        points: result.pointsAwarded,
        comboBonus: result.comboBonus,
        specialMagic: spellStep.castSpecialMagic,
        onComplete: () => {
          if (isGate && encounter?.gimmickType) {
            this.showToast(this.i18n.t(`combat.gateOpened.${encounter.gimmickType}`));
          }
          window.setTimeout(() => {
            if (this.state !== 'FEEDBACK') {
              this.activeStageScene?.endCombatFocus();
              return;
            }
            this.combatPanel.hidden = true;
            this.controlsBar.hidden = false;
            this.activeStageScene?.endCombatFocus();
            this.state = 'PLAYING';
            this.answerBusy = false;
            this.updateHud();
            if (document.activeElement instanceof HTMLElement) {
              document.activeElement.blur();
            }
            if (this.session?.getRemainingMandatoryCount() === 0) {
              this.activeStageScene?.startAutoWalkToGoal();
            } else {
              this.activeStageScene?.setMovementFrozen(false);
            }
          }, 260);
        },
      });
    } else {
      const msg = result.timedOut
        ? this.i18n.t('combat.timeout', { romaji: result.correctRomaji })
        : this.i18n.t('combat.wrong', { romaji: result.correctRomaji });
      this.showCombatFeedback(msg, false);
      this.showArcadeCallout(
        announcement.main,
        announcement.sub,
        announcement.tone,
        announcement.durationMs,
      );
      this.audio.playWrong();
      this.audio.playHpDamage();
      this.speakQuestion(question);
      this.activeStageScene?.playWrongAnimation(question.encounterId);

      if (result.isGameOver) {
        this.audio.stopBgm();
        this.audio.playGameOver();
        window.setTimeout(() => {
          this.state = 'GAME_OVER';
          this.answerBusy = false;
          this.combatPanel.hidden = true;
          this.dialogGameOver.showModal();
        }, 650);
      } else {
        window.setTimeout(() => {
          if (this.state !== 'FEEDBACK') return;
          this.state = 'ENCOUNTER';
          this.answerBusy = false;
          buttons.forEach((b) => {
            b.disabled = false;
            b.classList.remove('choice-btn--wrong');
          });
          this.startChallengeTimerIfNeeded();
        }, 550);
      }
    }
  }

  private showCombatFeedback(message: string, isOk: boolean): void {
    this.combatFeedback.textContent = message;
    this.combatFeedback.className = `combat-feedback ${isOk ? 'combat-feedback--ok' : 'combat-feedback--err'}`;
    this.combatFeedback.hidden = false;
    this.srStatus.textContent = message;
  }

  private handleGoalReached(): void {
    if (!this.session || this.state !== 'PLAYING') return;

    const remaining = this.session.getRemainingMandatoryCount();
    if (remaining > 0) {
      this.showToast(this.i18n.t('combat.mandatoryRemaining', { count: remaining }));
      return;
    }

    this.state = 'RESULT';
    this.activeStageScene?.setMovementFrozen(true);
    this.activeStageScene?.playGoalCelebration();
    this.audio.stopBgm();
    this.audio.playStageClear();
    this.showArcadeCallout(
      'STAGE CLEAR!',
      this.i18n.t('arcade.clear'),
      'clear',
      1100,
    );

    const summary = this.session.buildClearSummary();
    const nowUtcIso = new Date().toISOString();
    const levelBefore = computeDifficulty(this.progress.stageRecords).level;
    this.progress = applyStageClearToProgress(
      this.progress,
      summary.stageId,
      summary.score,
      summary.accuracyPercent,
      summary.medal,
      summary.carryOverGhostItemIds,
      nowUtcIso,
      summary.reviewedGhostItemIds,
    );
    this.checkpoint = null;
    const levelAfter = computeDifficulty(this.progress.stageRecords).level;
    const levelUp = getEl('result-level-up');
    levelUp.hidden = levelAfter <= levelBefore;
    levelUp.textContent = this.i18n.t('difficulty.up', { level: levelAfter });

    const nextStage = this.getNextStage(this.session.stage);
    if (nextStage) this.selectedMapStageId = nextStage.id;
    getEl<HTMLButtonElement>('btn-result-next').hidden = !nextStage || !this.isStageUnlocked(nextStage);
    getEl('result-next-preview').textContent = nextStage
      ? this.i18n.t('result.nextPreview', { stage: this.getStageName(nextStage) })
      : this.i18n.t('result.adventureComplete');

    const stageRecord = this.progress.stageRecords[summary.stageId];
    if (stageRecord) {
      void this.storage
        .commitStageClear({
          stageRecord,
          pendingGhostItemIds: this.progress.pendingGhostItemIds,
        })
        .catch(() => undefined);
    }

    getEl<HTMLElement>('result-medal').textContent = this.i18n.t(`result.medal.${summary.medal}`);
    getEl<HTMLElement>('result-score').textContent = String(summary.score);
    getEl<HTMLElement>('result-accuracy').textContent = `${summary.accuracyPercent}%`;
    getEl<HTMLElement>('result-max-combo').textContent = String(summary.maxCombo);
    getEl<HTMLElement>('result-scrolls').textContent = `${summary.scrollsCollected}/${summary.totalScrolls}`;

    const charsWrap = getEl<HTMLElement>('result-chars');
    charsWrap.innerHTML = '';
    for (const id of summary.practicedItemIds) {
      const item = this.content?.itemMap.get(id);
      if (!item) continue;
      const beforeBox = this.masteryBoxBeforeStage.get(id) ?? 0;
      const afterBox = this.progress.masteryByItem[id]?.box ?? beforeBox;
      const leveledUp = afterBox > beforeBox;

      const card = document.createElement('div');
      card.className = `result-char-card ${leveledUp ? 'result-char-card--up' : ''}`;

      const glyph = document.createElement('span');
      glyph.className = 'result-char-card__glyph';
      glyph.textContent = item.surface;

      const boxMeta = document.createElement('span');
      boxMeta.className = 'result-char-card__box';
      boxMeta.textContent = leveledUp ? `Box ${beforeBox}→${afterBox}` : `Box ${afterBox}/5`;

      card.append(glyph, boxMeta);
      charsWrap.appendChild(card);
    }

    const wordsWrap = getEl<HTMLElement>('result-words');
    wordsWrap.innerHTML = '';
    for (const word of this.content?.contentPack.words ?? []) {
      if (!word.itemIds.every((id) => Boolean(this.progress.masteryByItem[id]))) continue;
      if (!word.itemIds.some((id) => summary.practicedItemIds.includes(id))) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'result-word-btn';
      btn.lang = 'ja';
      btn.textContent = `🔊 ${word.surface} · ${this.i18n.t(word.meaningKey)}`;
      btn.addEventListener('click', () => this.audio.speakJapanese(word.surface, null, word.speech));
      wordsWrap.appendChild(btn);
    }

    getEl('result-words-wrap').hidden = wordsWrap.childElementCount === 0;

    if (this.jlsTicket && this.bossWorld === undefined) {
      void syncRanking(this.jlsTicket, getTotalScore(this.progress));
    }

    const clearedSession = this.session;
    const showResult = () => {
      this.dialogResult.showModal();
      const next = getEl<HTMLButtonElement>('btn-result-next');
      (next.hidden ? getEl<HTMLButtonElement>('btn-result-retry') : next).focus();
    };
    // The last stage of the adventure: the ending video plays before the result (docs/spec/game-design.md).
    if (!nextStage && this.bossWorld === undefined) {
      this.endingPlaying = true;
      window.setTimeout(() => {
        void playEnding({ skip: this.i18n.t('ending.skip'), play: this.i18n.t('ending.play') }).then(() => {
          this.endingPlaying = false;
          if (this.state !== 'RESULT' || this.session !== clearedSession) return;
          showResult();
          this.audio.startBgm('clear');
        });
      }, CLEAR_BGM_DELAY_MS);
      return;
    }
    window.setTimeout(showResult, 600);
    window.setTimeout(() => {
      if (this.state === 'RESULT' && this.session === clearedSession) this.audio.startBgm('clear');
    }, CLEAR_BGM_DELAY_MS);
  }

  private openPause(): void {
    if (this.state !== 'PLAYING' && this.state !== 'ENCOUNTER') return;
    this.stateBeforePause = this.state;
    this.state = 'PAUSED';
    this.stopChallengeTimer();
    this.audio.stopBgm();
    this.activeStageScene?.setMovementFrozen(true);
    this.persistCurrentCheckpoint();
    if (!this.dialogPause.open) {
      this.dialogPause.showModal();
    }
  }

  private resumeFromPause(): void {
    if (this.state !== 'PAUSED') return;
    if (this.dialogPause.open) {
      this.dialogPause.close();
    }
    this.state = this.stateBeforePause;
    this.audio.startBgm();
    if (this.state === 'PLAYING') {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      this.activeStageScene?.setMovementFrozen(false);
    } else if (this.state === 'ENCOUNTER') {
      this.resumeChallengeTimer();
    }
  }

  private exitToHome(): void {
    if (
      this.session &&
      (this.state === 'PLAYING' || this.state === 'ENCOUNTER' || this.state === 'PAUSED')
    ) {
      this.persistCurrentCheckpoint();
    }
    this.showHome();
  }

  private snapshotCheckpoint(): SavedCheckpoint | null {
    if (!this.session || !this.activeStageScene) return null;
    const pos = this.activeStageScene.getPlayerPosition();
    return this.session.createCheckpointSnapshot({
      playerX: pos.x,
      playerY: pos.y,
      checkpointX: pos.checkpointX,
      checkpointY: pos.checkpointY,
      nowUtcIso: new Date().toISOString(),
    });
  }

  private persistCurrentCheckpoint(): void {
    const cp = this.snapshotCheckpoint();
    if (!cp) return;
    this.checkpoint = cp;
    void this.storage.saveCheckpoint(cp).catch(() => undefined);
  }

  /** Saves where the player is, waits until it is stored, then closes the game (docs/spec/screen-design.md). */
  private async saveAndQuit(): Promise<void> {
    const button = getEl<HTMLButtonElement>('btn-pause-save-quit');
    const cp = this.snapshotCheckpoint();
    if (!cp || button.disabled) return;
    button.disabled = true;
    try {
      await this.storage.saveCheckpoint(cp);
    } catch {
      button.disabled = false;
      this.showToast(this.i18n.t('save.failed'));
      return;
    }
    button.disabled = false;
    this.checkpoint = cp;
    this.state = 'HOME';
    this.dialogPause.close();
    this.showHome();
    // A tab that JLS opened can usually be closed; when the browser refuses, say it is safe to close it.
    window.close();
    window.setTimeout(() => {
      if (!window.closed) this.showToast(this.i18n.t('save.closeTab'));
    }, 300);
  }

  private showToast(message: string): void {
    this.toastBanner.textContent = message;
    this.toastBanner.hidden = false;
    this.srStatus.textContent = message;
    if (this.toastTimerId !== null) {
      window.clearTimeout(this.toastTimerId);
    }
    this.toastTimerId = window.setTimeout(() => {
      this.toastBanner.hidden = true;
      this.toastTimerId = null;
    }, 2400);
  }
}
