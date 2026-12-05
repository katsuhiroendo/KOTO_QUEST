import Phaser from 'phaser';
import type { CollectibleKind, EncounterPlacement, StageConfig } from '../content/types';
import { generateGameTextures } from './textures';
import { drawBossProjectile } from './bossProjectile';

export const LOGICAL_WIDTH = 960;
export const LOGICAL_HEIGHT = 540;
export const RENDER_SCALE = 2;
export const PLAYER_SPEED = 240; // docs/spec/game-design.md
export const JUMP_VELOCITY = -650; // docs/spec/game-design.md
export const GRAVITY_Y = 1800; // docs/spec/game-design.md
export const ENCOUNTER_TRIGGER_DIST = 160; // docs/spec/game-design.md

// 2x crisp power-of-two sprite scales (256px hero & enemies -> strong presence per KQ-ARCADE-002 Section 16)
const HERO_ART_SCALE = 0.345;
/** Hero hitbox in source pixels of the 256×256 art: 86×186 from (85, 52); its bottom is 110px below the centre. */
const HERO_BODY = { width: 86, height: 186, offsetX: 85, offsetY: 52, feetBelowCentre: 110 } as const;
const SLIME_ART_SCALE = 0.295;
const SPIRIT_ART_SCALE = 0.31;
const GHOST_ART_SCALE = 0.32;
const COMBAT_CAMERA_ZOOM_MULT = 1.18;

// Maps logical screen coords (0..960, 0..540) to scrollFactor(0) coords at camera zoom = RENDER_SCALE
const SCREEN_OFFSET_X = (LOGICAL_WIDTH * (RENDER_SCALE - 1)) / 2;
const SCREEN_OFFSET_Y = (LOGICAL_HEIGHT * (RENDER_SCALE - 1)) / 2;

export interface VirtualInputState {
  left: boolean;
  right: boolean;
  jump: boolean;
}

export interface StageSceneCallbacks {
  onBossWarning: (art: string, windupMs: number) => void;
  onBossWave: () => void;
  onBossCharge: (percent: number | null) => void;
  onBossImpact: (hit: boolean) => boolean;
  onEncounterTriggered: (encounter: EncounterPlacement, index: number) => void;
  onCollectiblePicked: (collectibleId: string, kind: CollectibleKind) => void;
  onCheckpointActivated: (x: number, y: number) => void;
  onPitRespawn: () => void;
  onGoalReached: () => void;
  onJumpSound: () => void;
  onBounceSound: () => void;
  getSurfaceForEncounter: (encounter: EncounterPlacement, index: number) => {
    surface: string;
    isGhost: boolean;
  };
  isEncounterSolved: (encounterId: string) => boolean;
  isCollectibleTaken: (collectibleId: string) => boolean;
}

export interface StageSceneInitData {
  stage: StageConfig;
  spawnX: number;
  spawnY: number;
  checkpointX: number;
  checkpointY: number;
  reducedMotion: boolean;
  callbacks: StageSceneCallbacks;
}

interface ActiveEncounterVisual {
  readonly def: EncounterPlacement;
  readonly index: number;
  readonly sprite: Phaser.GameObjects.Image;
  readonly ghostAura?: Phaser.GameObjects.Image;
  readonly badgeBg: Phaser.GameObjects.Graphics;
  readonly badgeText: Phaser.GameObjects.Text;
  readonly blocker?: Phaser.GameObjects.Rectangle;
  bridgeObj?: Phaser.Physics.Arcade.Image;
  solved: boolean;
  isGhost: boolean;
  baseX: number;
  baseY: number;
}

interface ActiveCollectible {
  readonly id: string;
  readonly kind: CollectibleKind;
  readonly halo?: Phaser.GameObjects.Image;
  readonly sprite: Phaser.GameObjects.Image;
  readonly baseY: number;
}

interface ActiveBouncePad {
  readonly x: number;
  readonly y: number;
  readonly boostVelocity: number;
  readonly sprite: Phaser.GameObjects.Image;
  cooldownUntil: number;
}

export class StageScene extends Phaser.Scene {
  private initData!: StageSceneInitData;
  private player!: Phaser.Physics.Arcade.Sprite;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;

  private valleyParallaxLayer: Phaser.GameObjects.TileSprite | null = null;
  private giantTreesLayer: Phaser.GameObjects.TileSprite | null = null;
  private midHillsLayer: Phaser.GameObjects.TileSprite | null = null;
  private godRaysLayer!: Phaser.GameObjects.Image;
  private fgSilhouetteLayer!: Phaser.GameObjects.TileSprite;
  private petalEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private lightMoteEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private activeCombatEncounterId: string | null = null;
  private combatCameraActive = false;
  private worldWidth = 3840;

  // Priority 3 + Arcade-v2: Rotating Arcane Target Rings, Combat Dimmer, Speedlines & Player Aura
  private targetRingOuter: Phaser.GameObjects.Image | null = null;
  private targetRingInner: Phaser.GameObjects.Image | null = null;
  private combatDimmer: Phaser.GameObjects.Rectangle | null = null;
  private speedlinesLayer: Phaser.GameObjects.Image | null = null;
  private playerAura: Phaser.GameObjects.Image | null = null;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;

  private virtualInput: VirtualInputState = { left: false, right: false, jump: false };
  private prevVirtualJump = false;

  private bossAttack: {
    readonly visual: ActiveEncounterVisual;
    readonly graphics: Phaser.GameObjects.Graphics;
    elapsed: number;
    waveX: number;
    jumpPromptShown: boolean;
  } | null = null;

  private encounterVisuals = new Map<string, ActiveEncounterVisual>();
  private collectibles = new Map<string, ActiveCollectible>();
  private bouncePads: ActiveBouncePad[] = [];
  private checkpointFlags: { x: number; y: number; sprite: Phaser.GameObjects.Image; active: boolean }[] = [];
  private currentCheckpoint = { x: 96, y: 380 };

  private movementFrozen = false;
  private goalTriggered = false;
  private autoWalkToGoal = false;
  private walkAnimTimer = 0;
  private walkFrame = 0;
  private coyoteTimerMs = 0;
  private jumpBufferMs = 0;
  private wasOnFloor = true;
  private reducedMotion = false;
  private readyCallback: (() => void) | null = null;

  constructor() {
    super({ key: 'StageScene' });
  }

  public setReadyCallback(cb: () => void): void {
    this.readyCallback = cb;
  }

  public init(data: StageSceneInitData): void {
    this.initData = data;
    this.reducedMotion = data.reducedMotion;
    this.currentCheckpoint = { x: data.checkpointX, y: data.checkpointY };
    this.movementFrozen = false;
    this.goalTriggered = false;
    this.autoWalkToGoal = false;
    this.wasOnFloor = true;
    this.bossAttack = null;
    this.encounterVisuals.clear();
    this.collectibles.clear();
    this.bouncePads = [];
    this.checkpointFlags = [];
    this.targetRingOuter = null;
    this.targetRingInner = null;
  }

  private getWorldNumber(): number {
    const match = /^stage-(\d+)-/.exec(this.initData.stage.id);
    return Math.max(1, Math.min(7, match ? Number(match[1]) : 1));
  }

  public preload(): void {
    const worldNum = this.getWorldNumber();
    const valleyKey = `art-world0${worldNum}-valley`;
    const assets: [string, string][] = [
      ['art-world01-sky', './assets/art/backgrounds/world01/sky.webp'],
      [valleyKey, `./assets/art/backgrounds/world0${worldNum}/valley-panorama.webp`],
      ['art-prop-sakura', './assets/art/props/sakura-tree.webp'],
      ['art-prop-cottage', './assets/art/props/shrine-cottage.webp'],
      ['art-prop-lantern', './assets/art/props/stone-lantern.webp'],
      ['art-prop-torii', './assets/art/props/torii-gate.webp'],
      ['art-terrain-ground', './assets/art/terrain/ground-meadow.webp'],
      ['art-terrain-platform', './assets/art/terrain/platform-shrine.webp'],
      ['art-player-hero', './assets/art/characters/player/player-idle.png'],
      ['art-enemy-slime', './assets/art/characters/enemies/slime-grass.png'],
      ['art-enemy-shadow', './assets/art/characters/enemies/shadow-wisp.png'],
      ['art-enemy-lantern', './assets/art/characters/enemies/lantern-spirit.png'],
      ['art-enemy-ghost', './assets/art/characters/enemies/memory-ghost.png'],
    ];
    const boss = this.initData.stage.boss;
    if (boss) {
      const base = `./assets/art/bosses/${boss.art}`;
      assets.push(
        ['art-stage-boss', `${base}.webp`],
        ['art-stage-boss-charge', `${base}-charge.webp`],
        ['art-stage-boss-strike', `${base}-strike.webp`],
      );
    }
    for (const [key, path] of assets) {
      if (!this.textures.exists(key)) {
        this.load.image(key, path);
      }
    }
  }

  public create(): void {
    generateGameTextures(this);

    const stage = this.initData.stage;
    const worldW = stage.worldWidth ?? 3840;
    const worldH = stage.worldHeight ?? LOGICAL_HEIGHT;
    this.worldWidth = worldW;
    this.activeCombatEncounterId = null;
    this.combatCameraActive = false;

    this.physics.world.setBounds(0, 0, worldW, worldH + 140);
    this.physics.world.gravity.y = GRAVITY_Y;

    // 1. Hand-Painted Japanese Arcade Fantasy Multi-Layer Parallax (KQ-ARCADE-002 Section 29)
    // Layer 0: Dawn Sky Backdrop
    const skyKey = this.textures.exists('art-world01-sky') ? 'art-world01-sky' : 'bg-sky-fallback';
    this.add
      .image(SCREEN_OFFSET_X + LOGICAL_WIDTH / 2, SCREEN_OFFSET_Y + LOGICAL_HEIGHT / 2, skyKey)
      .setDisplaySize(LOGICAL_WIDTH, LOGICAL_HEIGHT)
      .setScrollFactor(0)
      .setDepth(-40)
      .setTint(stage.paletteTint ?? 0xffffff);

    // Layer 1: Bespoke Hand-Painted Seamless Per-World Japanese Fantasy Panorama (Worlds 1-7)
    const worldNum = this.getWorldNumber();
    const valleyKey = `art-world0${worldNum}-valley`;
    if (this.textures.exists(valleyKey)) {
      this.valleyParallaxLayer = this.add
        .tileSprite(
          SCREEN_OFFSET_X + LOGICAL_WIDTH / 2,
          SCREEN_OFFSET_Y + LOGICAL_HEIGHT / 2,
          LOGICAL_WIDTH,
          LOGICAL_HEIGHT,
          valleyKey,
        )
        .setTileScale(0.75, 0.75)
        .setScrollFactor(0)
        .setDepth(-34);
      this.giantTreesLayer = null;
      this.midHillsLayer = null;
    } else {
      this.giantTreesLayer = this.add
        .tileSprite(SCREEN_OFFSET_X + LOGICAL_WIDTH / 2, SCREEN_OFFSET_Y + 265, LOGICAL_WIDTH, 420, 'bg-giant-trees')
        .setScrollFactor(0)
        .setAlpha(0.54)
        .setDepth(-26);
      this.midHillsLayer = this.add
        .tileSprite(SCREEN_OFFSET_X + LOGICAL_WIDTH / 2, SCREEN_OFFSET_Y + 385, LOGICAL_WIDTH, 220, 'bg-meadow-mid')
        .setScrollFactor(0)
        .setDepth(-20);
    }

    // Layer 2: Soft Diagonal Golden Sunlit God-Rays
    this.godRaysLayer = this.add
      .image(SCREEN_OFFSET_X + LOGICAL_WIDTH / 2, SCREEN_OFFSET_Y + LOGICAL_HEIGHT / 2, 'fx-godrays')
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.42)
      .setDepth(-28);

    // Shimmering river water under gaps (flush with riverbank edge and extending below for zoomed combat camera)
    const waterGraphics = this.add.graphics().setDepth(-15);
    waterGraphics.fillStyle(0x38bdf8, 0.88);
    waterGraphics.fillRect(0, 470, worldW, 10);
    waterGraphics.fillStyle(0x0284c7, 0.92);
    waterGraphics.fillRect(0, 480, worldW, 72);
    waterGraphics.fillStyle(0x0c3c60, 0.98);
    waterGraphics.fillRect(0, 550, worldW, 180);
    waterGraphics.fillStyle(0xfef3c7, 0.56);
    for (let x = 20; x < worldW; x += 84) {
      waterGraphics.fillRoundedRect(x, 486, 44, 4, 2);
      waterGraphics.fillRoundedRect(x + 28, 504, 30, 3, 2);
      waterGraphics.fillRoundedRect(x + 10, 524, 36, 3, 2);
    }

    // 2. Hand-Painted Japanese Shrine Village & Weeping Sakura Scenery (No blocky vector circles!)
    const useArtCottage = this.textures.exists('art-prop-cottage');
    const hutPositions = [115, 2030];
    for (const hx of hutPositions) {
      if (useArtCottage) {
        this.add
          .image(hx, 466, 'art-prop-cottage')
          .setOrigin(0.5, 1)
          .setScale(0.36)
          .setDepth(-11);
      } else {
        this.add.image(hx, 392, 'prop-wooden-hut').setScale(0.5).setDepth(-11);
      }
    }

    const useArtSakura = this.textures.exists('art-prop-sakura');
    const treeDefs: readonly { x: number; scale: number; flip: boolean; alpha: number; depth: number }[] = [
      { x: 255, scale: 0.44, flip: false, alpha: 0.96, depth: -10 },
      { x: 645, scale: 0.48, flip: true, alpha: 0.94, depth: -12 },
      { x: 1210, scale: 0.42, flip: false, alpha: 0.95, depth: -10 },
      { x: 1710, scale: 0.46, flip: true, alpha: 0.92, depth: -12 },
      { x: 2210, scale: 0.45, flip: false, alpha: 0.95, depth: -10 },
      { x: 2660, scale: 0.49, flip: true, alpha: 0.93, depth: -12 },
      { x: 3175, scale: 0.44, flip: false, alpha: 0.96, depth: -10 },
      { x: 3540, scale: 0.5, flip: true, alpha: 0.96, depth: -10 },
    ];
    for (const td of treeDefs) {
      if (useArtSakura) {
        this.add
          .image(td.x, 470, 'art-prop-sakura')
          .setOrigin(0.5, 1)
          .setScale(td.scale)
          .setFlipX(td.flip)
          .setAlpha(td.alpha)
          .setDepth(td.depth);
      } else {
        this.add.image(td.x, 372, 'prop-sakura-tree').setScale(0.5).setDepth(-10).setAlpha(0.98);
      }
    }

    const useArtLantern = this.textures.exists('art-prop-lantern');
    const lanternPositions = [318, 1555, 1945, 3255, 3575];
    for (const lx of lanternPositions) {
      if (useArtLantern) {
        this.add
          .image(lx, 468, 'art-prop-lantern')
          .setOrigin(0.5, 1)
          .setScale(0.24)
          .setDepth(-8);
      } else {
        this.add.image(lx, 424, 'prop-lantern').setScale(0.5).setDepth(-8);
      }
    }

    // 3. Hand-Painted Mossy Meadow Ground & Carved Shrine Floating Platforms
    this.platforms = this.physics.add.staticGroup();
    const useArtGround = this.textures.exists('art-terrain-ground');
    const useArtPlatform = this.textures.exists('art-terrain-platform');

    for (const seg of stage.groundSegments ?? []) {
      if (useArtGround) {
        // Seamless painterly meadow strip (256x80 logical tiling) with lush grass overhanging seg.y
        const groundStrip = this.add
          .tileSprite(seg.x + seg.width / 2, seg.y + 42, seg.width, 96, 'art-terrain-ground')
          .setTileScale(0.5, 0.6)
          .setDepth(-2);
        groundStrip.setOrigin(0.5, 0.5);
      } else {
        const tileCount = Math.ceil(seg.width / 128);
        for (let i = 0; i < tileCount; i += 1) {
          const remaining = seg.width - i * 128;
          const drawW = Math.min(128, remaining);
          const tx = seg.x + i * 128 + drawW / 2;
          this.add
            .image(tx, seg.y + 40, 'tile-ground')
            .setDisplaySize(drawW, 80)
            .setDepth(-2);
        }
      }
      // Deep earthy subterranean layers extending below logical bottom for zoomed combat camera
      this.add
        .rectangle(seg.x + seg.width / 2, seg.y + 158, seg.width, 168, 0x221510, 1)
        .setDepth(-3);
      this.add
        .rectangle(seg.x + seg.width / 2, seg.y + 218, seg.width, 96, 0x140d0a, 1)
        .setDepth(-3);
      const collider = this.add
        .rectangle(seg.x + seg.width / 2, seg.y + 40, seg.width, 80, 0x000000, 0)
        .setOrigin(0.5);
      this.physics.add.existing(collider, true);
      this.platforms.add(collider);
    }

    for (const plat of stage.platforms ?? []) {
      if (useArtPlatform) {
        const visHeight = Math.max(46, Math.round(plat.width * 0.34));
        this.add
          .image(plat.x + plat.width / 2, plat.y - 4, 'art-terrain-platform')
          .setOrigin(0.5, 0)
          .setDisplaySize(plat.width + 14, visHeight)
          .setDepth(-1);
        const collider = this.add
          .rectangle(plat.x + plat.width / 2, plat.y + 12, plat.width, 24, 0x000000, 0)
          .setOrigin(0.5);
        this.physics.add.existing(collider, true);
        this.platforms.add(collider);
        const pBody = collider.body as Phaser.Physics.Arcade.StaticBody;
        pBody.checkCollision.down = false;
        pBody.checkCollision.left = false;
        pBody.checkCollision.right = false;
      } else {
        const img = this.add
          .image(plat.x + plat.width / 2, plat.y + 14, 'tile-platform')
          .setDisplaySize(plat.width, 28)
          .setDepth(-1);
        this.physics.add.existing(img, true);
        this.platforms.add(img);
        const pBody = img.body as Phaser.Physics.Arcade.StaticBody;
        pBody.checkCollision.down = false;
        pBody.checkCollision.left = false;
        pBody.checkCollision.right = false;
      }
    }

    // 4. Bouncy Festival Taiko Drum Pads
    for (const pad of stage.bouncePads ?? []) {
      const sprite = this.add.image(pad.x, pad.y, 'prop-bounce-pad').setScale(0.5).setDepth(3);
      this.bouncePads.push({
        x: pad.x,
        y: pad.y,
        boostVelocity: pad.boostVelocity ?? -860,
        sprite,
        cooldownUntil: 0,
      });
    }

    // 5. Checkpoints & Hand-Painted Goal Torii Shrine
    for (const cp of stage.checkpoints ?? []) {
      const active = cp.x <= this.currentCheckpoint.x;
      const sprite = this.add
        .image(cp.x, 428, active ? 'prop-checkpoint-active' : 'prop-checkpoint-idle')
        .setScale(0.5)
        .setDepth(-4);
      this.checkpointFlags.push({ x: cp.x, y: cp.y, sprite, active });
    }
    if (stage.goal) {
      if (this.textures.exists('art-prop-torii')) {
        this.add
          .image(stage.goal.x, stage.goal.y + 6, 'art-prop-torii')
          .setOrigin(0.5, 1)
          .setScale(0.46)
          .setDepth(-3);
      } else {
        this.add.image(stage.goal.x, stage.goal.y - 84, 'prop-goal-shrine').setScale(0.5).setDepth(-3);
      }
    }

    // 6. Player Character (Hand-Painted KOTO TRAVELER, decoupled physics hitbox per KQ-ART-001 3.2)
    const useHandPaintedHero = this.textures.exists('art-player-hero');
    this.player = this.physics.add
      .sprite(
        this.initData.spawnX,
        this.initData.spawnY,
        useHandPaintedHero ? 'art-player-hero' : 'koto-idle',
      )
      .setScale(useHandPaintedHero ? HERO_ART_SCALE : 0.5);
    this.player.setDepth(10);
    this.player.setCollideWorldBounds(true);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (useHandPaintedHero) {
      body.setSize(HERO_BODY.width, HERO_BODY.height);
      body.setOffset(HERO_BODY.offsetX, HERO_BODY.offsetY);
    } else {
      body.setSize(52, 96);
      body.setOffset(30, 24);
    }
    this.physics.add.collider(this.player, this.platforms);

    // 7. Encounters (8 Hand-Painted Word Spirits + 2 Gimmick Gates)
    const encounters = stage.encounters ?? [];
    const activeBossId = encounters.find(
      (enc) => enc.bossRound && !this.initData.callbacks.isEncounterSolved(enc.id),
    )?.id;
    encounters.forEach((enc, index) => {
      const solved = this.initData.callbacks.isEncounterSolved(enc.id);
      const { surface, isGhost } = this.initData.callbacks.getSurfaceForEncounter(enc, index);

      let textureKey: string;
      let spriteScale = 0.5;
      let yPos = enc.y;
      const customBoss = Boolean(enc.bossRound && this.textures.exists('art-stage-boss'));
      if (customBoss) {
        textureKey = 'art-stage-boss';
        spriteScale = 0.63;
        yPos = 455;
      } else if (enc.kind === 'gate') {
        if (enc.gimmickType === 'bridge') {
          textureKey = 'prop-bridge-pillar';
          yPos = 420;
        } else if (this.textures.exists('art-prop-torii')) {
          textureKey = 'art-prop-torii';
          spriteScale = 0.36;
          yPos = 392;
        } else {
          textureKey = solved ? 'prop-torii-open' : 'prop-torii-sealed';
          yPos = 382;
        }
      } else if (isGhost) {
        textureKey = this.textures.exists('art-enemy-ghost') ? 'art-enemy-ghost' : 'monster-ghost';
        spriteScale = this.textures.exists('art-enemy-ghost') ? GHOST_ART_SCALE : 0.5;
      } else if (enc.spriteType === 'ink' && this.textures.exists('art-enemy-shadow')) {
        textureKey = 'art-enemy-shadow';
        spriteScale = SPIRIT_ART_SCALE;
      } else if (enc.spriteType === 'lantern' && this.textures.exists('art-enemy-lantern')) {
        textureKey = 'art-enemy-lantern';
        spriteScale = SPIRIT_ART_SCALE;
      } else if ((enc.spriteType === 'slime' || enc.spriteType === 'sakura') && this.textures.exists('art-enemy-slime')) {
        textureKey = 'art-enemy-slime';
        spriteScale = SLIME_ART_SCALE;
      } else {
        textureKey = `monster-${enc.spriteType ?? 'slime'}`;
      }

      const sprite = this.add.image(enc.x, yPos, textureKey).setScale(spriteScale).setDepth(6);
      if (enc.kind === 'enemy' && enc.spriteType === 'sakura' && textureKey === 'art-enemy-slime') {
        sprite.setTint(0xfbcfe8);
      }
      if (enc.kind === 'gate' && enc.gimmickType === 'torii' && textureKey === 'art-prop-torii' && !solved) {
        sprite.setTint(0xd8b4fe);
      }
      if (isGhost) {
        sprite.setAlpha(0.92);
      }
      if (enc.bossRound) {
        if (customBoss) {
          sprite.setOrigin(0.53, 1);
        } else {
          sprite.setScale(spriteScale * 1.55);
          sprite.setTint(enc.spriteType === 'ink' ? 0xb3a7ff : 0xffb4d6);
        }
        sprite.setVisible(enc.id === activeBossId);
      }
      if (solved && enc.kind === 'enemy') {
        sprite.setVisible(false);
      }

      // Additive spirit glow aura for Memory Ghosts (Priority 3)
      const ghostAura = this.add
        .image(enc.x, yPos, 'fx-bloom-burst')
        .setScale(0.55)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(isGhost && !solved ? 0.55 : 0)
        .setDepth(5);

      const badgeY = this.getBadgeY(enc, yPos, surface);
      const badgeBg = this.add.graphics().setDepth(15);
      const badgeText = this.add
        .text(enc.x, badgeY, surface, {
          fontFamily: '"Hiragino Sans", "Noto Sans JP", system-ui, sans-serif',
          fontSize: this.getBadgeFontSize(surface),
          fontStyle: 'bold',
          color: '#172033',
        })
        .setOrigin(0.5)
        .setDepth(16);
      this.drawCharacterBadge(badgeBg, enc.x, badgeY, badgeText.width, isGhost, enc.kind === 'gate');

      if (solved || (enc.bossRound && (customBoss || enc.id !== activeBossId))) {
        badgeBg.setVisible(false);
        badgeText.setVisible(false);
      }

      let blocker: Phaser.GameObjects.Rectangle | undefined;
      if (enc.kind === 'gate' && enc.gimmickType === 'torii' && !solved) {
        blocker = this.add.rectangle(enc.x + 8, 380, 24, 170, 0x000000, 0);
        this.physics.add.existing(blocker, true);
        this.physics.add.collider(this.player, blocker);
      }

      const visual: ActiveEncounterVisual = {
        def: enc,
        index,
        sprite,
        ghostAura,
        badgeBg,
        badgeText,
        ...(blocker !== undefined ? { blocker } : {}),
        solved,
        isGhost,
        baseX: enc.x,
        baseY: yPos,
      };

      if (enc.kind === 'gate' && enc.gimmickType === 'bridge' && enc.bridge && solved) {
        this.spawnBridgeForVisual(visual);
      }

      this.encounterVisuals.set(enc.id, visual);
    });

    // 8. Collectibles (Star Coins & 3 Secret Word Scrolls)
    for (const c of stage.collectibles ?? []) {
      if (this.initData.callbacks.isCollectibleTaken(c.id)) continue;
      const kind = c.kind ?? 'coin';
      const texKey = kind === 'treasure' ? 'item-treasure' : kind === 'scroll' ? 'item-scroll' : 'item-coin';
      const sprite = this.add.image(c.x, c.y, texKey).setScale(kind === 'treasure' ? 0.62 : 0.5).setDepth(5);
      const halo =
        kind === 'treasure'
          ? this.add.image(c.x, c.y, 'fx-bloom-burst').setScale(0.5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6).setDepth(4)
          : undefined;
      this.collectibles.set(c.id, { id: c.id, kind, sprite, baseY: c.y, ...(halo ? { halo } : {}) });
    }

    // 9. Priority 2: Foreground Silhouette Grass Layer (scrolls faster than camera for 2.5D depth!)
    this.fgSilhouetteLayer = this.add
      .tileSprite(
        SCREEN_OFFSET_X + LOGICAL_WIDTH / 2,
        SCREEN_OFFSET_Y + LOGICAL_HEIGHT - 36,
        LOGICAL_WIDTH,
        130,
        'fg-silhouette-grass',
      )
      .setScrollFactor(0)
      .setDepth(35)
      .setAlpha(0.88);

    // 10. Priority 3 + Arcade-v2: Combat Dimming Veil, Radial Speedlines, Player Aura & Target Rings
    this.combatDimmer = this.add
      .rectangle(
        SCREEN_OFFSET_X + LOGICAL_WIDTH / 2,
        SCREEN_OFFSET_Y + LOGICAL_HEIGHT / 2,
        LOGICAL_WIDTH + 60,
        LOGICAL_HEIGHT + 60,
        0x111728,
        0,
      )
      .setScrollFactor(0)
      .setDepth(4);

    this.speedlinesLayer = this.add
      .image(
        SCREEN_OFFSET_X + LOGICAL_WIDTH / 2,
        SCREEN_OFFSET_Y + LOGICAL_HEIGHT / 2,
        'fx-speedlines',
      )
      .setDisplaySize(LOGICAL_WIDTH, LOGICAL_HEIGHT)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
      .setDepth(5);

    this.playerAura = this.add
      .image(this.player.x, this.player.y + 4, 'fx-player-aura')
      .setScale(0.42)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
      .setDepth(9);

    this.targetRingOuter = this.add
      .image(0, 0, 'fx-magic-ring-outer')
      .setScale(0.55)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(14)
      .setVisible(false);
    this.targetRingInner = this.add
      .image(0, 0, 'fx-magic-ring-inner')
      .setScale(0.55)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(14)
      .setVisible(false);

    // 11. Ambient Drifting Sakura Petals + Luminous Magic Motes
    if (!this.reducedMotion) {
      this.createAmbientParticles();
    }

    // 12. Camera Follow (1920x1080 Hi-DPI canvas zoomed 2x onto 960x540 logical world!)
    this.cameras.main.setZoom(RENDER_SCALE);
    this.cameras.main.setBounds(0, 0, worldW, LOGICAL_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12, -90, 170);

    // 13. Keyboard Inputs
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A, false);
      this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D, false);
      this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W, false);
      this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE, false);
    }

    if (this.readyCallback) {
      this.readyCallback();
    }
  }

  public getBadges(): ReadonlyArray<{ surface: string; textWidth: number; frameWidth: number }> {
    return [...this.encounterVisuals.values()].map(({ badgeBg, badgeText }) => ({
      surface: badgeText.text,
      textWidth: badgeText.width,
      frameWidth: Number(badgeBg.getData('frameWidth')),
    }));
  }

  private getBadgeFontSize(surface: string): number {
    return surface.length <= 2 ? 30 : surface.length <= 4 ? 25 : 21;
  }

  /** The bridge post stands right beside an enemy, so its badge moves up when it holds a word. */
  private getBadgeY(def: EncounterPlacement, baseY: number, surface: string): number {
    if (def.kind === 'gate' && def.gimmickType === 'torii') return baseY - 94;
    return baseY - (def.kind === 'gate' && surface.length > 1 ? 116 : 56);
  }

  private drawCharacterBadge(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    textWidth: number,
    isGhost: boolean,
    isGate: boolean,
  ): void {
    g.clear();
    const width = Math.max(54, Math.ceil(textWidth) + 26);
    const left = cx - width / 2;
    g.setData('frameWidth', width);
    const borderColor = isGhost ? 0x0ea5e9 : isGate ? 0xc2410c : 0x92400e;
    const accentColor = isGhost ? 0x7dd3fc : isGate ? 0xfacc15 : 0xd4a359;
    const fillColor = isGhost ? 0xf0f9ff : isGate ? 0xfffbeb : 0xfffdf5;

    g.fillStyle(0x0f172a, 0.3);
    g.fillRoundedRect(left + 1, cy - 23, width, 52, 13);
    g.fillStyle(fillColor, 0.98);
    g.lineStyle(3, borderColor, 1);
    g.fillRoundedRect(left, cy - 26, width, 52, 13);
    g.strokeRoundedRect(left, cy - 26, width, 52, 13);
    g.lineStyle(1.4, accentColor, 0.9);
    g.strokeRoundedRect(left + 4, cy - 22, width - 8, 44, 9);
  }

  private createAmbientParticles(): void {
    this.destroyAmbientParticles();
    this.petalEmitter = this.add
      .particles(SCREEN_OFFSET_X, SCREEN_OFFSET_Y, 'fx-petal', {
        x: { min: 0, max: LOGICAL_WIDTH + 200 },
        y: -15,
        lifespan: 6800,
        speedX: { min: -52, max: -18 },
        speedY: { min: 20, max: 46 },
        rotate: { min: 0, max: 360 },
        scale: { start: 0.58, end: 0.34 },
        alpha: { start: 0.92, end: 0.2 },
        frequency: 360,
        quantity: 1,
      })
      .setScrollFactor(0)
      .setDepth(26);

    // Subtle floating luminous light motes (Reference 2 atmosphere!)
    this.lightMoteEmitter = this.add
      .particles(SCREEN_OFFSET_X, SCREEN_OFFSET_Y, 'fx-sparkle', {
        x: { min: 40, max: LOGICAL_WIDTH - 40 },
        y: { min: 140, max: LOGICAL_HEIGHT - 60 },
        lifespan: 4200,
        speedX: { min: -12, max: 12 },
        speedY: { min: -18, max: -6 },
        scale: { start: 0.28, end: 0 },
        alpha: { start: 0.72, end: 0 },
        blendMode: 'ADD',
        frequency: 620,
        quantity: 1,
      })
      .setScrollFactor(0)
      .setDepth(24);
  }

  private destroyAmbientParticles(): void {
    if (this.petalEmitter) {
      this.petalEmitter.destroy();
      this.petalEmitter = null;
    }
    if (this.lightMoteEmitter) {
      this.lightMoteEmitter.destroy();
      this.lightMoteEmitter = null;
    }
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      for (const visual of this.encounterVisuals.values()) {
        if (visual.def.bossRound && this.initData.stage.boss && !visual.solved) {
          visual.sprite.setPosition(visual.baseX, visual.baseY).setAngle(0).setScale(0.63);
        }
      }
      this.destroyAmbientParticles();
    } else if (!this.petalEmitter && this.sys.isActive()) {
      this.createAmbientParticles();
    }
  }

  public setMovementFrozen(frozen: boolean): void {
    this.movementFrozen = frozen;
    if (this.player?.body) {
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      body.moves = !frozen;
      if (frozen) {
        body.setVelocity(0, 0);
        this.resetPlayerPose();
      }
    }
    if (!frozen) {
      this.hideTargetRings();
    }
  }

  /**
   * After the last mandatory target is solved, walk the hero right to the
   * goal torii on its own. Player input is ignored so the hero cannot turn back.
   */
  public startAutoWalkToGoal(): void {
    this.autoWalkToGoal = true;
    this.setMovementFrozen(false);
  }

  public isAutoWalkingToGoal(): boolean {
    return this.autoWalkToGoal;
  }

  private hasGroundAt(x: number): boolean {
    const stage = this.initData.stage;
    for (const seg of stage.groundSegments ?? []) {
      if (x >= seg.x && x <= seg.x + seg.width) return true;
    }
    for (const visual of this.encounterVisuals.values()) {
      const b = visual.def.bridge;
      if (b && visual.bridgeObj && x >= b.x && x <= b.x + b.width) return true;
    }
    return false;
  }

  public setVirtualInput(partial: Partial<VirtualInputState>): void {
    this.virtualInput = { ...this.virtualInput, ...partial };
  }

  /** Items still on the course, with whether they are drawn, for tests. */
  public getItems(): { id: string; kind: string; x: number; y: number; visible: boolean }[] {
    return [...this.collectibles.values()].map((c) => ({
      id: c.id, kind: c.kind, x: c.sprite.x, y: c.sprite.y, visible: c.sprite.visible && c.sprite.alpha > 0,
    }));
  }

  /** Exact hero pose and camera scroll, for tests that look for jitter. */
  public getHeroMotion(): { x: number; y: number; scaleX: number; scaleY: number; scrollX: number; scrollY: number; onFloor: boolean } {
    const body = this.player?.body as Phaser.Physics.Arcade.Body | undefined;
    const cam = this.cameras.main;
    return {
      x: this.player?.x ?? 0, y: this.player?.y ?? 0,
      scaleX: this.player?.scaleX ?? 0, scaleY: this.player?.scaleY ?? 0,
      scrollX: cam.scrollX, scrollY: cam.scrollY, onFloor: Boolean(body?.blocked.down),
    };
  }

  public getPlayerPosition(): { x: number; y: number; checkpointX: number; checkpointY: number } {
    return {
      x: Math.round(this.player?.x ?? this.initData.spawnX),
      y: Math.round(this.player?.y ?? this.initData.spawnY),
      checkpointX: this.currentCheckpoint.x,
      checkpointY: this.currentCheckpoint.y,
    };
  }

  public isCombatCameraActive(): boolean {
    return this.combatCameraActive;
  }

  public getCameraZoom(): number {
    return this.cameras?.main?.zoom ?? RENDER_SCALE;
  }

  public showTargetRingsForEncounter(encounterId: string): void {
    const visual = this.encounterVisuals.get(encounterId);
    if (!visual || !this.targetRingOuter || !this.targetRingInner) return;

    this.activeCombatEncounterId = encounterId;
    this.combatCameraActive = true;

    // Face-off orientation: Koto faces target enemy
    this.player.setFlipX(visual.sprite.x < this.player.x);

    // KQ-ARCADE-002 Section 15 & 17: Dim non-target enemies and suppress duplicate exploration badge on active target
    for (const [id, other] of this.encounterVisuals.entries()) {
      if (id === encounterId) {
        other.sprite.setAlpha(other.isGhost ? 0.96 : 1);
        other.sprite.setDepth(11);
        other.badgeBg.setVisible(false);
        other.badgeText.setVisible(false);
      } else if (!other.solved) {
        other.sprite.setAlpha(0.32);
        other.badgeBg.setAlpha(0.25);
        other.badgeText.setAlpha(0.25);
      }
    }

    const tx = visual.sprite.x;
    const ty = visual.sprite.y;
    this.targetRingOuter
      .setPosition(tx, ty)
      .setVisible(true)
      .setAlpha(0.95)
      .setScale(0.2)
      .setTint(visual.isGhost ? 0x69dfff : 0xffffff);
    this.targetRingInner
      .setPosition(tx, ty)
      .setVisible(true)
      .setAlpha(0.92)
      .setScale(0.2)
      .setTint(visual.isGhost ? 0xa5f3fc : 0xffe3a3);

    this.tweens.add({
      targets: [this.targetRingOuter, this.targetRingInner],
      scale: visual.def.kind === 'gate' ? 0.84 : 0.68,
      duration: this.reducedMotion ? 60 : 220,
      ease: 'Back.easeOut',
    });

    // Arcade-v2 Battle Atmosphere: dramatic dimming + subtle radial speedlines + Koto aura
    if (this.combatDimmer) {
      this.tweens.add({
        targets: this.combatDimmer,
        fillAlpha: 0.44,
        duration: this.reducedMotion ? 50 : 180,
      });
    }
    if (this.speedlinesLayer && !this.reducedMotion) {
      this.tweens.add({
        targets: this.speedlinesLayer,
        alpha: 0.28,
        duration: 200,
      });
    }
    if (this.playerAura) {
      this.playerAura.setPosition(this.player.x, this.player.y + 4);
      this.tweens.add({
        targets: this.playerAura,
        alpha: 0.82,
        scale: 0.6,
        duration: this.reducedMotion ? 50 : 200,
      });
    }

    // KQ-ARCADE-002 Section 15: Combat Camera Framing (both Koto & enemy prominent in middle band ABOVE bottom Command Deck!)
    if (this.cameras?.main) {
      const cam = this.cameras.main;
      const targetZoom = this.reducedMotion ? RENDER_SCALE : RENDER_SCALE * COMBAT_CAMERA_ZOOM_MULT;
      const visW = LOGICAL_WIDTH / (targetZoom / RENDER_SCALE);
      const midX = (this.player.x + visual.sprite.x) / 2;
      const midY = (this.player.y + visual.sprite.y) / 2;
      const clampedX = Math.max(visW / 2, Math.min(this.worldWidth - visW / 2, midX));
      // Offset camera downward so midY sits at ~47% screen height (cleanly above bottom 21% deck & below top HUD + seal!)
      const targetCamY = Math.max(255, Math.min(448, midY + 18));

      cam.setBounds(0, 0, this.worldWidth, LOGICAL_HEIGHT + 165);
      cam.stopFollow();
      if (this.reducedMotion) {
        cam.centerOn(clampedX, targetCamY);
      } else {
        cam.zoomTo(targetZoom, 210, 'Sine.easeOut');
        cam.pan(clampedX, targetCamY, 210, 'Sine.easeOut');
      }
    }
  }

  private hideRingsOnly(): void {
    this.targetRingOuter?.setVisible(false);
    this.targetRingInner?.setVisible(false);
  }

  /** Ends the combat close-up after a correct answer, once the answer panel has closed. */
  public endCombatFocus(): void {
    if (this.combatCameraActive) this.hideTargetRings();
  }

  public hideTargetRings(): void {
    this.activeCombatEncounterId = null;
    this.combatCameraActive = false;
    this.targetRingOuter?.setVisible(false);
    this.targetRingInner?.setVisible(false);

    // Restore non-target enemy alphas & unsolved exploration badges
    for (const other of this.encounterVisuals.values()) {
      other.sprite.setDepth(6);
      if (!other.solved && other.sprite.visible) {
        other.sprite.setAlpha(other.isGhost ? 0.92 : 1);
        const showBadge = !other.def.bossRound || !this.initData.stage.boss;
        other.badgeBg.setVisible(showBadge).setAlpha(1);
        other.badgeText.setVisible(showBadge).setAlpha(1);
      }
    }

    if (this.combatDimmer) {
      this.tweens.add({
        targets: this.combatDimmer,
        fillAlpha: 0,
        duration: this.reducedMotion ? 50 : 200,
      });
    }
    if (this.speedlinesLayer) {
      this.tweens.add({
        targets: this.speedlinesLayer,
        alpha: 0,
        duration: this.reducedMotion ? 50 : 160,
      });
    }
    if (this.playerAura) {
      this.tweens.add({
        targets: this.playerAura,
        alpha: 0,
        scale: 0.42,
        duration: this.reducedMotion ? 50 : 200,
      });
    }
    if (this.cameras?.main) {
      const cam = this.cameras.main;
      cam.setBounds(0, 0, this.worldWidth, LOGICAL_HEIGHT);
      if (this.reducedMotion) {
        cam.setZoom(RENDER_SCALE);
      } else {
        cam.zoomTo(RENDER_SCALE, 220, 'Sine.easeOut');
      }
      cam.startFollow(this.player, true, 0.12, 0.12, -90, 170);
    }
  }

  public refreshEncounterBadge(encounterId: string, surface: string, isGhost: boolean): void {
    const visual = this.encounterVisuals.get(encounterId);
    if (!visual) return;
    visual.isGhost = isGhost;
    if (isGhost && visual.def.kind === 'enemy') {
      const useArtGhost = this.textures.exists('art-enemy-ghost');
      visual.sprite.clearTint();
      visual.sprite.setTexture(useArtGhost ? 'art-enemy-ghost' : 'monster-ghost');
      visual.sprite.setScale(useArtGhost ? GHOST_ART_SCALE : 0.5);
      visual.sprite.setAlpha(0.94);
      visual.ghostAura?.setAlpha(0.6);
    }
    const badgeY = this.getBadgeY(visual.def, visual.baseY, surface);
    visual.badgeText.setText(surface).setFontSize(this.getBadgeFontSize(surface));
    this.drawCharacterBadge(
      visual.badgeBg,
      visual.baseX,
      badgeY,
      visual.badgeText.width,
      isGhost,
      visual.def.kind === 'gate',
    );
    visual.badgeBg.setPosition(visual.sprite.x - visual.baseX, 0);
    visual.badgeText.setPosition(visual.sprite.x, badgeY);
    this.showTargetRingsForEncounter(encounterId);
  }

  private spawnBridgeForVisual(visual: ActiveEncounterVisual): void {
    const b = visual.def.bridge;
    if (!b || visual.bridgeObj) return;
    const bridge = this.physics.add
      .staticImage(b.x + b.width / 2, b.y + 17, 'tile-bridge')
      .setDisplaySize(b.width, 34)
      .setDepth(2);
    bridge.refreshBody();
    this.platforms.add(bridge);
    const bBody = bridge.body as Phaser.Physics.Arcade.StaticBody;
    bBody.checkCollision.left = false;
    bBody.checkCollision.right = false;
    bBody.checkCollision.down = false;
    visual.bridgeObj = bridge;
  }

  private spawnDustPuff(x: number, y: number, count = 5): void {
    if (this.reducedMotion) return;
    const emitter = this.add.particles(x, y, 'fx-dust', {
      speedX: { min: -55, max: 55 },
      speedY: { min: -35, max: -5 },
      scale: { start: 0.45, end: 0 },
      alpha: { start: 0.75, end: 0 },
      lifespan: 300,
      emitting: false,
    });
    emitter.setDepth(8);
    emitter.explode(count);
    this.time.delayedCall(350, () => emitter.destroy());
  }

  private spawnShockwave(x: number, y: number): void {
    if (this.reducedMotion) return;
    const ring = this.add
      .image(x, y, 'fx-shockwave')
      .setScale(0.25)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(27);
    this.tweens.add({
      targets: ring,
      scale: 1.65,
      alpha: 0,
      duration: 360,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  public playCorrectAnimation(params: {
    encounterId: string;
    surface: string;
    romaji: string;
    points: number;
    comboBonus: number;
    specialMagic?: boolean;
    onComplete: () => void;
  }): void {
    const visual = this.encounterVisuals.get(params.encounterId);
    if (!visual) {
      this.hideTargetRings();
      params.onComplete();
      return;
    }

    const isSpecial = Boolean(params.specialMagic);
    visual.solved = true;
    if (this.textures.exists('art-player-hero')) {
      this.tweens.add({
        targets: this.player,
        scaleY: HERO_ART_SCALE * (isSpecial ? 1.12 : 1.07),
        scaleX: HERO_ART_SCALE * (isSpecial ? 0.93 : 0.96),
        yoyo: true,
        duration: isSpecial ? 220 : 180,
      });
    } else {
      this.player.setTexture('koto-cast');
    }

    const startX = this.player.x + (this.player.flipX ? -24 : 24);
    const startY = this.player.y - 14;
    const targetX = visual.sprite.x;
    const targetY = visual.sprite.y;

    // 1. Additive luminous cast charge bloom at Koto's calligraphy staff tip
    const castFlare = this.add
      .image(startX, startY - 6, 'fx-bloom-burst')
      .setScale(isSpecial ? 0.35 : 0.2)
      .setTint(isSpecial ? 0xffe3a3 : 0x69dfff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(22);
    this.tweens.add({
      targets: castFlare,
      scale: isSpecial ? 1.15 : 0.65,
      alpha: 0,
      duration: isSpecial ? 320 : 240,
      onComplete: () => castFlare.destroy(),
    });

    // 1b. SPELL READY Special Magic Beam (KQ-ARCADE-002 Section 24)
    if (isSpecial && !this.reducedMotion) {
      if (this.targetRingOuter && this.targetRingInner) {
        this.tweens.add({
          targets: [this.targetRingOuter, this.targetRingInner],
          scale: 1.05,
          duration: 180,
          ease: 'Back.easeOut',
        });
      }
      const beam = this.add.graphics().setDepth(21);
      beam.lineStyle(18, 0x69dfff, 0.35);
      beam.lineBetween(startX, startY, targetX, targetY);
      beam.lineStyle(8, 0xffe3a3, 0.9);
      beam.lineBetween(startX, startY, targetX, targetY);
      beam.lineStyle(3, 0xffffff, 1);
      beam.lineBetween(startX, startY, targetX, targetY);
      this.tweens.add({
        targets: beam,
        alpha: 0,
        duration: 360,
        ease: 'Quad.easeOut',
        onComplete: () => beam.destroy(),
      });
    }

    // 2. Luminous additive Calligraphy Magic Orb + sparkling trail
    const orb = this.add
      .image(startX, startY, 'fx-magic-orb')
      .setScale(isSpecial ? 0.92 : 0.6)
      .setTint(isSpecial ? 0xffe3a3 : 0xffffff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(22);

    let trail: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
    if (!this.reducedMotion) {
      trail = this.add.particles(0, 0, 'fx-sparkle', {
        follow: orb,
        speed: { min: 15, max: 50 },
        scale: { start: 0.5, end: 0 },
        alpha: { start: 1, end: 0 },
        blendMode: 'ADD',
        lifespan: 280,
        frequency: 18,
      });
      trail.setDepth(21);
    }

    const duration = this.reducedMotion ? 120 : 270;

    this.tweens.add({
      targets: orb,
      x: targetX,
      y: targetY,
      scale: { from: 0.5, to: 1.25 },
      duration,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        orb.destroy();
        if (trail) {
          trail.stop();
          this.time.delayedCall(300, () => trail?.destroy());
        }

        // 3. Shatter Arcane Target Rings outward in additive bloom!
        if (this.targetRingOuter && this.targetRingInner && !this.reducedMotion) {
          this.tweens.add({
            targets: [this.targetRingOuter, this.targetRingInner],
            scale: 1.35,
            alpha: 0,
            duration: 260,
            ease: 'Cubic.easeOut',
            onComplete: () => this.hideRingsOnly(),
          });
        } else {
          this.hideRingsOnly();
        }
        // The combat camera stays on the hero and the enemy until the answer panel closes
        // (GameController calls endCombatFocus), so the knockback is not hidden behind the panel.

        // 4. Arcade-v2 Special-Move Impact: 65ms Hit-Stop White Flash -> Dual Cross-Slash + Double Shockwave + Knockback!
        const executeImpact = (): void => {
          visual.sprite.clearTint();
          visual.sprite.setTintMode(Phaser.TintModes.MULTIPLY);

          const bloom = this.add
            .image(targetX, targetY, 'fx-bloom-burst')
            .setScale(0.45)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(29);
          this.tweens.add({
            targets: bloom,
            scale: params.comboBonus > 0 ? 1.85 : 1.42,
            alpha: 0,
            duration: 380,
            ease: 'Cubic.easeOut',
            onComplete: () => bloom.destroy(),
          });

          if (!this.reducedMotion) {
            const slash1 = this.add
              .image(targetX, targetY, 'fx-slash-arc')
              .setScale(0.6)
              .setRotation(-0.62)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(30);
            this.tweens.add({
              targets: slash1,
              scale: 1.45,
              rotation: 0.52,
              alpha: 0,
              duration: 290,
              ease: 'Quad.easeOut',
              onComplete: () => slash1.destroy(),
            });

            const slash2 = this.add
              .image(targetX, targetY, 'fx-slash-arc')
              .setScale(0.55)
              .setTint(0x38e8ff)
              .setRotation(1.15)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(30);
            this.tweens.add({
              targets: slash2,
              scale: 1.38,
              rotation: 2.25,
              alpha: 0,
              duration: 320,
              ease: 'Quad.easeOut',
              onComplete: () => slash2.destroy(),
            });
          }

          this.spawnShockwave(targetX, targetY);
          if (!this.reducedMotion) {
            this.time.delayedCall(75, () => this.spawnShockwave(targetX, targetY));
            if (isSpecial) {
              this.time.delayedCall(145, () => this.spawnShockwave(targetX, targetY));
              const slash3 = this.add
                .image(targetX, targetY, 'fx-slash-arc')
                .setScale(0.75)
                .setTint(0xffe3a3)
                .setRotation(0.12)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setDepth(31);
              this.tweens.add({
                targets: slash3,
                scale: 1.85,
                rotation: -0.9,
                alpha: 0,
                duration: 360,
                ease: 'Quad.easeOut',
                onComplete: () => slash3.destroy(),
              });
            }
          }
          this.spawnSparkleBurst(targetX, targetY, isSpecial ? 34 : params.comboBonus > 0 ? 28 : 22);
          if (!this.reducedMotion) {
            this.cameras.main.shake(150, isSpecial ? 0.008 : params.comboBonus > 0 ? 0.0065 : 0.0045);
          }

          if (params.comboBonus > 0) {
            this.spawnSparkleBurst(this.player.x, this.player.y - 16, 16);
          }

          const bonusTxt = params.comboBonus > 0 ? `\n✦ CHAIN +${params.comboBonus}!` : '';
          const popup = this.add
            .text(
              targetX,
              targetY - 48,
              `${params.surface} = ${params.romaji}\n+${params.points}${bonusTxt}`,
              {
                fontFamily: '"Hiragino Sans", "Noto Sans JP", system-ui, sans-serif',
                fontSize: '24px',
                fontStyle: 'bold',
                align: 'center',
                color: params.comboBonus > 0 ? '#fde047' : '#ffffff',
                stroke: '#0c1220',
                strokeThickness: 7,
              },
            )
            .setOrigin(0.5)
            .setDepth(32);

          this.tweens.add({
            targets: popup,
            y: targetY - 122,
            alpha: 0,
            duration: 1100,
            ease: 'Cubic.easeOut',
            onComplete: () => popup.destroy(),
          });

          visual.badgeBg.setVisible(false);
          visual.badgeText.setVisible(false);
          visual.ghostAura?.setVisible(false);

          if (visual.def.kind === 'gate') {
            if (visual.def.gimmickType === 'bridge') {
              this.spawnBridgeForVisual(visual);
              if (visual.bridgeObj) {
                visual.bridgeObj.setAlpha(0);
                this.tweens.add({
                  targets: visual.bridgeObj,
                  alpha: 1,
                  duration: 380,
                });
              }
            } else {
              if (this.textures.exists('art-prop-torii')) {
                visual.sprite.clearTint();
              } else {
                visual.sprite.setTexture('prop-torii-open');
              }
              if (visual.blocker) {
                visual.blocker.destroy();
              }
            }
            this.time.delayedCall(250, () => {
              this.resetPlayerPose();
              params.onComplete();
            });
          } else {
            const bossRound = visual.def.bossRound;
            const next = bossRound ? [...this.encounterVisuals.values()].find(
              (candidate) => candidate.def.bossRound === bossRound + 1,
            ) : undefined;
            const customBoss = Boolean(bossRound && this.initData.stage.boss);
            if (customBoss) {
              this.setBossPose(visual, 'charge');
              visual.sprite.clearTint();
            }
            this.tweens.add({
              targets: visual.sprite,
              alpha: customBoss && next ? 1 : 0,
              scale: customBoss ? 0.63 : visual.sprite.scale * 1.15,
              x: visual.sprite.x + (customBoss ? (this.reducedMotion ? 0 : 28) : this.reducedMotion ? 16 : 110),
              y: visual.sprite.y - (customBoss ? (this.reducedMotion ? 0 : 8) : this.reducedMotion ? 24 : 68),
              angle: this.reducedMotion ? 0 : customBoss ? 9 : 280,
              duration: this.reducedMotion ? 120 : 340,
              ease: 'Cubic.easeOut',
              onComplete: () => {
                visual.sprite.setVisible(false);
                next?.sprite.setVisible(true).setAlpha(1);
                if (!customBoss) {
                  next?.badgeBg.setVisible(true).setAlpha(1);
                  next?.badgeText.setVisible(true).setAlpha(1);
                }
                this.resetPlayerPose();
                params.onComplete();
              },
            });
          }
        };

        if (!this.reducedMotion && visual.def.kind === 'enemy') {
          visual.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
          this.cameras.main.zoomTo(RENDER_SCALE * (COMBAT_CAMERA_ZOOM_MULT + 0.04), 50, 'Quad.easeOut');
          this.time.delayedCall(55, () => {
            if (this.sys.isActive()) {
              executeImpact();
            }
          });
        } else {
          executeImpact();
        }
      },
    });
  }

  public playWrongAnimation(encounterId: string): void {
    if (this.textures.exists('art-player-hero')) {
      this.player.setTint(0xf87171);
    } else {
      this.player.setTexture('koto-hurt');
    }
    if (!this.reducedMotion) {
      this.cameras.main.shake(175, 0.0055);
      this.cameras.main.flash(140, 215, 45, 45, false);
    }
    const visual = this.encounterVisuals.get(encounterId);
    if (visual && !this.reducedMotion) {
      this.tweens.add({
        targets: visual.sprite,
        y: visual.baseY - 14,
        yoyo: true,
        duration: 140,
      });
    }
    this.time.delayedCall(340, () => {
      if (this.player && this.sys.isActive()) {
        this.resetPlayerPose();
      }
    });
  }

  private resetPlayerPose(): void {
    if (!this.player) return;
    this.player.clearTint();
    this.player.setAngle(0);
    if (this.textures.exists('art-player-hero')) {
      this.player.setTexture('art-player-hero');
      this.player.setScale(HERO_ART_SCALE);
    } else {
      this.player.setTexture('koto-idle');
      this.player.setScale(0.5);
    }
  }

  public playGoalCelebration(): void {
    const goal = this.initData.stage.goal;
    if (!goal) return;
    this.spawnShockwave(goal.x, goal.y - 90);
    this.spawnSparkleBurst(goal.x, goal.y - 90, 22);
    if (!this.reducedMotion) {
      this.time.delayedCall(200, () => this.spawnSparkleBurst(goal.x - 50, goal.y - 125, 18));
      this.time.delayedCall(380, () => this.spawnSparkleBurst(goal.x + 50, goal.y - 115, 18));
    }
  }

  private spawnSparkleBurst(x: number, y: number, count = 14): void {
    const n = this.reducedMotion ? Math.min(4, count) : count;
    const emitter = this.add.particles(x, y, 'fx-sparkle', {
      speed: { min: 55, max: 205 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.65, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: 'ADD',
      lifespan: 580,
      emitting: false,
    });
    emitter.setDepth(28);
    emitter.explode(n);
    this.time.delayedCall(640, () => emitter.destroy());
  }

  private setBossPose(visual: ActiveEncounterVisual, pose: 'idle' | 'charge' | 'strike'): void {
    const key = pose === 'idle' ? 'art-stage-boss' : `art-stage-boss-${pose}`;
    if (visual.sprite.texture.key !== key && this.textures.exists(key)) {
      visual.sprite.setTexture(key);
    }
  }

  private updateBossAttack(delta: number, body: Phaser.Physics.Arcade.Body): boolean {
    const attack = this.bossAttack;
    const boss = this.initData.stage.boss;
    if (!attack || !boss) return false;

    attack.elapsed += delta;
    const ground = 460;
    const { graphics, visual } = attack;
    graphics.clear();
    if (!attack.jumpPromptShown && attack.elapsed >= boss.windupMs - 180) {
      attack.jumpPromptShown = true;
      this.initData.callbacks.onBossWave();
    }
    if (attack.elapsed < boss.windupMs) {
      this.setBossPose(visual, 'charge');
      visual.sprite.setAngle(0).setScale(0.63);
      const windup = Math.min(1, attack.elapsed / 230);
      visual.sprite.x = visual.baseX + (this.reducedMotion ? 0 : 15 * windup);
      this.initData.callbacks.onBossCharge(Math.floor(attack.elapsed / boss.windupMs * 100));
      const width = 420 * (attack.elapsed / boss.windupMs);
      graphics.fillStyle(0xffd36a, 0.28).fillRect(visual.def.x - 420, ground - 7, 420, 7);
      graphics.fillStyle(0xffd36a, 0.9).fillRect(visual.def.x - width, ground - 7, width, 7);
      return true;
    }

    this.initData.callbacks.onBossCharge(null);
    this.setBossPose(visual, 'strike');
    const lunge = Math.max(0, 1 - (attack.elapsed - boss.windupMs) / 360);
    visual.sprite.x = visual.baseX - (this.reducedMotion ? 0 : 23 * lunge);
    const previousX = attack.waveX;
    attack.waveX = visual.def.x - boss.waveSpeed * (attack.elapsed - boss.windupMs) / 1000;
    drawBossProjectile(graphics, attack.waveX, ground, attack.elapsed, this.reducedMotion);

    const crossedPlayer = attack.waveX <= body.right && previousX >= body.left;
    if (crossedPlayer || attack.waveX <= visual.def.x - 440) {
      const hit = crossedPlayer && body.bottom > ground - 30;
      graphics.destroy();
      this.bossAttack = null;
      this.setBossPose(visual, 'idle');
      visual.sprite.setPosition(visual.baseX, visual.baseY);
      this.setMovementFrozen(true);
      if (this.initData.callbacks.onBossImpact(hit)) {
        this.initData.callbacks.onEncounterTriggered(visual.def, visual.index);
      }
    }
    return true;
  }

  /**
   * Pose squash/stretch changes the hero's scale, and Phaser scales the hitbox with it. Without this the
   * feet moved ~2px with each pose, so the hero left the floor, took the jump pose, sank back in and landed,
   * every other frame — a fine shake while standing. Keep the hitbox bottom fixed for any scale.
   */
  private keepHeroFeetPlanted(): void {
    if (!this.player?.body || this.player.texture.key !== 'art-player-hero') return;
    const scaleY = Math.abs(this.player.scaleY) || HERO_ART_SCALE;
    const offsetY = (HERO_ART_SCALE * HERO_BODY.feetBelowCentre) / scaleY - (HERO_BODY.height - 128);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (Math.abs(body.offset.y - offsetY) > 0.001) body.setOffset(HERO_BODY.offsetX, offsetY);
  }

  public update(time: number, delta: number): void {
    this.keepHeroFeetPlanted();
    // Multi-layer Parallax + Foreground 2.5D depth (1.28x!)
    const camX = this.cameras.main.worldView.x;
    if (this.valleyParallaxLayer) {
      this.valleyParallaxLayer.tilePositionX = camX * 0.22;
    }
    if (this.giantTreesLayer) {
      this.giantTreesLayer.tilePositionX = camX * 0.34;
    }
    if (this.midHillsLayer) {
      this.midHillsLayer.tilePositionX = camX * 0.56;
    }
    this.fgSilhouetteLayer.tilePositionX = camX * 1.28;

    // Gentle sunlit god-ray shimmer + Arcade battle aura & speedline pulse
    if (!this.reducedMotion) {
      this.godRaysLayer.setAlpha(0.36 + Math.sin(time * 0.0012) * 0.09);
      if (this.playerAura && this.playerAura.alpha > 0.02) {
        this.playerAura.setPosition(this.player.x, this.player.y + 4);
        this.playerAura.setScale(0.56 + Math.sin(time * 0.008) * 0.05);
      }
      if (this.speedlinesLayer && this.speedlinesLayer.alpha > 0.02) {
        this.speedlinesLayer.setScale(1 + Math.sin(time * 0.012) * 0.018);
      }
      if (this.activeCombatEncounterId) {
        const activeVisual = this.encounterVisuals.get(this.activeCombatEncounterId);
        if (activeVisual && activeVisual.isGhost && activeVisual.ghostAura) {
          activeVisual.ghostAura.setPosition(activeVisual.sprite.x, activeVisual.sprite.y);
          activeVisual.ghostAura.setAlpha(0.55 + Math.sin(time * 0.007) * 0.22);
        }
      }
    }

    // Counter-rotating luminous Arcane Magic Target Rings during encounter!
    if (this.targetRingOuter?.visible && this.targetRingInner?.visible && !this.reducedMotion) {
      this.targetRingOuter.rotation += delta * 0.0014;
      this.targetRingInner.rotation -= delta * 0.0022;
    }

    // Alive world animations (monster patrol + ghost pulse + collectibles)
    if (!this.reducedMotion) {
      for (const visual of this.encounterVisuals.values()) {
        if (visual.def.bossRound && this.initData.stage.boss) {
          if (!visual.solved && visual.sprite.visible && !this.bossAttack) {
            const guarding = this.activeCombatEncounterId === visual.def.id;
            const weightShift = Math.sin(time * 0.004);
            visual.sprite.setPosition(
              visual.baseX + weightShift * (guarding ? 19 : 4),
              visual.baseY - Math.abs(weightShift) * (guarding ? 10 : 2),
            );
            visual.sprite.setAngle(weightShift * (guarding ? 7 : 1.5));
            visual.sprite.setScale(0.63 * (1 - weightShift * 0.035), 0.63 * (1 + weightShift * 0.075));
          }
          continue;
        }
        if (!visual.solved && visual.def.kind === 'enemy') {
          if (!this.movementFrozen) {
            const offsetX = Math.sin(time * 0.0018 + visual.index * 1.7) * 14;
            const offsetY = Math.sin(time * 0.0048 + visual.index) * 4;
            visual.sprite.x = visual.baseX + offsetX;
            visual.sprite.y = visual.baseY + offsetY;
            const badgeY = visual.baseY - 56 + offsetY * 0.6;
            visual.badgeBg.setPosition(offsetX, offsetY * 0.6);
            visual.badgeText.setPosition(visual.baseX + offsetX, badgeY);
          }
          if (visual.isGhost && visual.ghostAura) {
            visual.ghostAura.setPosition(visual.sprite.x, visual.sprite.y);
            visual.ghostAura.setAlpha(0.45 + Math.sin(time * 0.005) * 0.2);
          }
        }
      }
      let cIdx = 0;
      for (const item of this.collectibles.values()) {
        item.sprite.y = item.baseY + Math.sin(time * 0.0045 + cIdx) * 3.5;
        if (item.kind === 'coin') {
          item.sprite.scaleX = 0.42 + Math.sin(time * 0.0055 + cIdx) * 0.09;
        }
        if (item.halo) {
          item.halo.setPosition(item.sprite.x, item.sprite.y);
          item.halo.setAlpha(0.45 + Math.sin(time * 0.006) * 0.25);
          item.halo.setScale(0.5 + Math.sin(time * 0.004) * 0.06);
          item.sprite.rotation = Math.sin(time * 0.003) * 0.12;
        }
        cIdx += 1;
      }
    }

    if (this.movementFrozen) {
      return;
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onFloor = body.blocked.down;

    if (onFloor && !this.wasOnFloor) {
      this.spawnDustPuff(this.player.x, this.player.y + 24, 5);
    }
    this.wasOnFloor = onFloor;

    if (onFloor) {
      this.coyoteTimerMs = 95;
    } else {
      this.coyoteTimerMs = Math.max(0, this.coyoteTimerMs - delta);
    }

    const auto = this.autoWalkToGoal;
    const moveLeft =
      !auto &&
      (Boolean(this.cursors?.left?.isDown) ||
        Boolean(this.keyA?.isDown) ||
        this.virtualInput.left);
    const moveRight =
      auto ||
      Boolean(this.cursors?.right?.isDown) ||
      Boolean(this.keyD?.isDown) ||
      this.virtualInput.right;

    // Auto-walk: hop over any break in the ground (or a wall) on the way to the goal.
    const autoJump =
      auto && onFloor && (!this.hasGroundAt(this.player.x + 70) || body.blocked.right);
    const jumpHeld =
      autoJump ||
      (auto && body.velocity.y < 0) ||
      Boolean(this.cursors?.up?.isDown) ||
      Boolean(this.keyW?.isDown) ||
      Boolean(this.keySpace?.isDown) ||
      this.virtualInput.jump;

    const keyboardJumpPressed =
      (this.cursors?.up ? Phaser.Input.Keyboard.JustDown(this.cursors.up) : false) ||
      (this.keyW ? Phaser.Input.Keyboard.JustDown(this.keyW) : false) ||
      (this.keySpace ? Phaser.Input.Keyboard.JustDown(this.keySpace) : false);
    const virtualJumpJustPressed = this.virtualInput.jump && !this.prevVirtualJump;
    this.prevVirtualJump = this.virtualInput.jump;

    if (auto ? autoJump : keyboardJumpPressed || virtualJumpJustPressed) {
      this.jumpBufferMs = 115;
    } else {
      this.jumpBufferMs = Math.max(0, this.jumpBufferMs - delta);
    }

    if (this.bossAttack) {
      body.setVelocityX(0);
    } else if (moveLeft && !moveRight) {
      body.setVelocityX(-PLAYER_SPEED);
      this.player.setFlipX(true);
    } else if (moveRight && !moveLeft) {
      body.setVelocityX(PLAYER_SPEED);
      this.player.setFlipX(false);
    } else {
      body.setVelocityX(0);
    }

    if (this.jumpBufferMs > 0 && this.coyoteTimerMs > 0) {
      body.setVelocityY(JUMP_VELOCITY);
      this.coyoteTimerMs = 0;
      this.jumpBufferMs = 0;
      this.spawnDustPuff(this.player.x, this.player.y + 24, 4);
      this.initData.callbacks.onJumpSound();
    }

    if (!jumpHeld && body.velocity.y < -260) {
      body.setVelocityY(body.velocity.y * 0.88);
    }

    // Bouncy Festival Taiko Drum Pads
    for (const pad of this.bouncePads) {
      if (
        time > pad.cooldownUntil &&
        Math.abs(this.player.x - pad.x) < 28 &&
        Math.abs(this.player.y + 22 - pad.y) < 26 &&
        body.velocity.y >= -40
      ) {
        pad.cooldownUntil = time + 280;
        body.setVelocityY(pad.boostVelocity);
        this.spawnSparkleBurst(pad.x, pad.y - 6, 10);
        this.initData.callbacks.onBounceSound();
        if (!this.reducedMotion) {
          this.tweens.add({
            targets: pad.sprite,
            scaleY: 0.34,
            scaleX: 0.62,
            yoyo: true,
            duration: 110,
          });
        }
      }
    }

    // Player animation frames / crisp motion (zero idle blur & zero negative-angle clipping)
    if (this.textures.exists('art-player-hero')) {
      this.player.setAngle(0);
      if (!onFloor) {
        this.player.setScale(HERO_ART_SCALE * 0.95, HERO_ART_SCALE * 1.06);
      } else if (Math.abs(body.velocity.x) > 10) {
        const stride = Math.abs(Math.sin(time * 0.016));
        this.player.setScale(
          HERO_ART_SCALE * (1 + stride * 0.025),
          HERO_ART_SCALE * (1 - stride * 0.03),
        );
      } else {
        this.player.setScale(HERO_ART_SCALE, HERO_ART_SCALE);
      }
      this.keepHeroFeetPlanted();
    } else if (!onFloor) {
      this.player.setTexture('koto-jump');
    } else if (Math.abs(body.velocity.x) > 10) {
      this.walkAnimTimer += delta;
      if (this.walkAnimTimer >= 130) {
        this.walkAnimTimer = 0;
        this.walkFrame = this.walkFrame === 0 ? 1 : 0;
      }
      this.player.setTexture(this.walkFrame === 0 ? 'koto-walk1' : 'koto-walk2');
    } else {
      this.player.setTexture('koto-idle');
    }

    // Pitfall recovery -> checkpoint respawn
    if (this.player.y > LOGICAL_HEIGHT + 35) {
      this.player.setPosition(this.currentCheckpoint.x, this.currentCheckpoint.y);
      body.setVelocity(0, 0);
      this.spawnSparkleBurst(this.currentCheckpoint.x, this.currentCheckpoint.y, 10);
      this.initData.callbacks.onPitRespawn();
      return;
    }

    // Checkpoint activation
    for (const cp of this.checkpointFlags) {
      if (!cp.active && Math.abs(this.player.x - cp.x) < 42) {
        cp.active = true;
        cp.sprite.setTexture('prop-checkpoint-active');
        this.currentCheckpoint = { x: cp.x, y: cp.y };
        this.spawnSparkleBurst(cp.x, cp.y - 20, 12);
        this.initData.callbacks.onCheckpointActivated(cp.x, cp.y);
      }
    }

    // Collectible pickup
    for (const [id, item] of this.collectibles.entries()) {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.sprite.x, item.sprite.y);
      if (dist < 40) {
        this.spawnSparkleBurst(item.sprite.x, item.sprite.y, item.kind === 'treasure' ? 30 : item.kind === 'scroll' ? 18 : 8);
        if (item.kind !== 'coin') {
          this.spawnShockwave(item.sprite.x, item.sprite.y);
        }
        item.halo?.destroy();
        item.sprite.destroy();
        this.collectibles.delete(id);
        this.initData.callbacks.onCollectiblePicked(id, item.kind);
      }
    }

    if (this.updateBossAttack(delta, body)) return;

    // Encounter trigger check (grounded only)
    if (onFloor) {
      for (const visual of this.encounterVisuals.values()) {
        if (visual.solved || !visual.sprite.visible) continue;
        const dx = Math.abs(this.player.x - visual.def.x);
        const boss = this.initData.stage.boss;
        const continuingBoss = boss && (visual.def.bossRound ?? 0) > 1;
        const range = continuingBoss ? ENCOUNTER_TRIGGER_DIST + 50 : ENCOUNTER_TRIGGER_DIST;
        if (dx <= range && this.player.x <= visual.def.x + 36) {
          if (boss && visual.def.bossRound) {
            this.bossAttack = {
              visual, elapsed: 0, waveX: visual.def.x, jumpPromptShown: false,
              graphics: this.add.graphics().setDepth(14),
            };
            body.setVelocityX(0);
            this.initData.callbacks.onBossWarning(boss.art, boss.windupMs);
          } else {
            this.setMovementFrozen(true);
            this.initData.callbacks.onEncounterTriggered(visual.def, visual.index);
          }
          return;
        }
      }
    }

    // Goal check
    const goal = this.initData.stage.goal;
    if (goal && !this.goalTriggered && Math.abs(this.player.x - goal.x) <= 58) {
      this.goalTriggered = true;
      this.initData.callbacks.onGoalReached();
      this.time.delayedCall(1500, () => {
        if (!this.movementFrozen) {
          this.goalTriggered = false;
        }
      });
    }
  }
}
