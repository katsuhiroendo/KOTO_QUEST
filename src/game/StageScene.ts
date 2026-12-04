import Phaser from 'phaser';
import type { EncounterPlacement, StageConfig } from '../content/types';
import { generateGameTextures } from './textures';

export const LOGICAL_WIDTH = 960;
export const LOGICAL_HEIGHT = 540;
export const PLAYER_SPEED = 240; // docs/spec/game-design.md
export const JUMP_VELOCITY = -650; // docs/spec/game-design.md
export const GRAVITY_Y = 1800; // docs/spec/game-design.md
export const ENCOUNTER_TRIGGER_DIST = 160; // docs/spec/game-design.md

export interface VirtualInputState {
  left: boolean;
  right: boolean;
  jump: boolean;
}

export interface StageSceneCallbacks {
  onEncounterTriggered: (encounter: EncounterPlacement, index: number) => void;
  onCollectiblePicked: (collectibleId: string, kind: 'coin' | 'scroll') => void;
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
  readonly badgeBg: Phaser.GameObjects.Graphics;
  readonly badgeText: Phaser.GameObjects.Text;
  readonly blocker?: Phaser.GameObjects.Rectangle;
  bridgeObj?: Phaser.Physics.Arcade.Image;
  solved: boolean;
  baseX: number;
  baseY: number;
}

interface ActiveCollectible {
  readonly id: string;
  readonly kind: 'coin' | 'scroll';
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

  private cloudsLayer!: Phaser.GameObjects.TileSprite;
  private mountainsLayer!: Phaser.GameObjects.TileSprite;
  private hillsLayer!: Phaser.GameObjects.TileSprite;
  private petalEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;

  private virtualInput: VirtualInputState = { left: false, right: false, jump: false };
  private prevVirtualJump = false;

  private encounterVisuals = new Map<string, ActiveEncounterVisual>();
  private collectibles = new Map<string, ActiveCollectible>();
  private bouncePads: ActiveBouncePad[] = [];
  private checkpointFlags: { x: number; y: number; sprite: Phaser.GameObjects.Image; active: boolean }[] = [];
  private currentCheckpoint = { x: 96, y: 380 };

  private movementFrozen = false;
  private goalTriggered = false;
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
    this.wasOnFloor = true;
    this.encounterVisuals.clear();
    this.collectibles.clear();
    this.bouncePads = [];
    this.checkpointFlags = [];
  }

  public create(): void {
    generateGameTextures(this);

    const stage = this.initData.stage;
    const worldW = stage.worldWidth ?? 3840;
    const worldH = stage.worldHeight ?? LOGICAL_HEIGHT;

    this.physics.world.setBounds(0, 0, worldW, worldH + 140);
    this.physics.world.gravity.y = GRAVITY_Y;

    // 1. Multi-layer Parallax Background
    this.add.image(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, 'bg-sky').setScrollFactor(0).setDepth(-40);

    this.cloudsLayer = this.add
      .tileSprite(LOGICAL_WIDTH / 2, 112, LOGICAL_WIDTH, 220, 'bg-clouds')
      .setScrollFactor(0)
      .setDepth(-35);

    this.mountainsLayer = this.add
      .tileSprite(LOGICAL_WIDTH / 2, 265, LOGICAL_WIDTH, 300, 'bg-mountains')
      .setScrollFactor(0)
      .setDepth(-30);

    this.hillsLayer = this.add
      .tileSprite(LOGICAL_WIDTH / 2, 368, LOGICAL_WIDTH, 260, 'bg-hills')
      .setScrollFactor(0)
      .setDepth(-25);

    // Shimmering river water under gaps
    const waterGraphics = this.add.graphics().setDepth(-15);
    waterGraphics.fillStyle(0x0ea5e9, 0.78);
    waterGraphics.fillRect(0, 496, worldW, 52);
    waterGraphics.fillStyle(0xe0f2fe, 0.58);
    for (let x = 20; x < worldW; x += 84) {
      waterGraphics.fillRoundedRect(x, 506, 44, 5, 3);
      waterGraphics.fillRoundedRect(x + 28, 518, 30, 4, 2);
    }

    // 2. Scenery Props (Hi-DPI 2x scaled to 0.5)
    const treePositions = [180, 580, 1210, 1980, 2580, 3160, 3540];
    for (const tx of treePositions) {
      this.add.image(tx, 374, 'prop-sakura-tree').setScale(0.5).setDepth(-12).setAlpha(0.96);
    }
    const lanternPositions = [260, 1520, 1940, 3230, 3570];
    for (const lx of lanternPositions) {
      this.add.image(lx, 424, 'prop-lantern').setScale(0.5).setDepth(-8);
    }

    // 3. Terrain & One-Way Floating Platforms
    this.platforms = this.physics.add.staticGroup();

    for (const seg of stage.groundSegments ?? []) {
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
      const collider = this.add
        .rectangle(seg.x + seg.width / 2, seg.y + 40, seg.width, 80, 0x000000, 0)
        .setOrigin(0.5);
      this.physics.add.existing(collider, true);
      this.platforms.add(collider);
    }

    for (const plat of stage.platforms ?? []) {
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

    // 4. Bouncy Taiko Drum Pads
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

    // 5. Checkpoints
    for (const cp of stage.checkpoints ?? []) {
      const active = cp.x <= this.currentCheckpoint.x;
      const sprite = this.add
        .image(cp.x, 428, active ? 'prop-checkpoint-active' : 'prop-checkpoint-idle')
        .setScale(0.5)
        .setDepth(-4);
      this.checkpointFlags.push({ x: cp.x, y: cp.y, sprite, active });
    }

    // 6. Goal Shrine
    if (stage.goal) {
      this.add.image(stage.goal.x, stage.goal.y - 84, 'prop-goal-shrine').setScale(0.5).setDepth(-3);
    }

    // 7. Player Character (Koto, 2x Hi-DPI scaled to 0.5)
    this.player = this.physics.add
      .sprite(this.initData.spawnX, this.initData.spawnY, 'koto-idle')
      .setScale(0.5);
    this.player.setDepth(10);
    this.player.setCollideWorldBounds(true);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    // Unscaled texture coords (112x128 @ 2x -> 26x48 logical hitbox)
    body.setSize(52, 96);
    body.setOffset(30, 24);

    this.physics.add.collider(this.player, this.platforms);

    // 8. Encounters (8 Enemies + 2 Gimmick Gates)
    const encounters = stage.encounters ?? [];
    encounters.forEach((enc, index) => {
      const solved = this.initData.callbacks.isEncounterSolved(enc.id);
      const { surface, isGhost } = this.initData.callbacks.getSurfaceForEncounter(enc, index);

      let textureKey: string;
      let yPos = enc.y;
      if (enc.kind === 'gate') {
        if (enc.gimmickType === 'bridge') {
          textureKey = 'prop-bridge-pillar';
          yPos = 420;
        } else {
          textureKey = solved ? 'prop-torii-open' : 'prop-torii-sealed';
          yPos = 382;
        }
      } else if (isGhost) {
        textureKey = 'monster-ghost';
      } else {
        textureKey = `monster-${enc.spriteType ?? 'slime'}`;
      }

      const sprite = this.add.image(enc.x, yPos, textureKey).setScale(0.5).setDepth(6);
      if (solved && enc.kind === 'enemy') {
        sprite.setVisible(false);
      }

      // Stylized Ema/Calligraphy emblem badge above monster/gate
      const badgeY = enc.kind === 'gate' && enc.gimmickType === 'torii' ? yPos - 94 : yPos - 56;
      const badgeBg = this.add.graphics().setDepth(15);
      this.drawCharacterBadge(badgeBg, enc.x, badgeY, isGhost, enc.kind === 'gate');
      const badgeText = this.add
        .text(enc.x, badgeY, surface, {
          fontFamily: '"Hiragino Sans", "Noto Sans JP", system-ui, sans-serif',
          fontSize: '30px',
          fontStyle: 'bold',
          color: '#172033',
        })
        .setOrigin(0.5)
        .setDepth(16);

      if (solved) {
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
        badgeBg,
        badgeText,
        ...(blocker !== undefined ? { blocker } : {}),
        solved,
        baseX: enc.x,
        baseY: yPos,
      };

      if (enc.kind === 'gate' && enc.gimmickType === 'bridge' && enc.bridge && solved) {
        this.spawnBridgeForVisual(visual);
      }

      this.encounterVisuals.set(enc.id, visual);
    });

    // 9. Collectibles (Star Coins & 3 Secret Word Scrolls)
    for (const c of stage.collectibles ?? []) {
      if (this.initData.callbacks.isCollectibleTaken(c.id)) continue;
      const kind = c.kind ?? 'coin';
      const texKey = kind === 'scroll' ? 'item-scroll' : 'item-coin';
      const sprite = this.add.image(c.x, c.y, texKey).setScale(0.5).setDepth(5);
      this.collectibles.set(c.id, { id: c.id, kind, sprite, baseY: c.y });
    }

    // 10. Ambient Drifting Sakura Petals
    if (!this.reducedMotion) {
      this.createSakuraPetals();
    }

    // 11. Camera Follow
    this.cameras.main.setBounds(0, 0, worldW, LOGICAL_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12, -90, 20);

    // 12. Keyboard Inputs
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

  private drawCharacterBadge(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    isGhost: boolean,
    isGate: boolean,
  ): void {
    g.clear();
    const borderColor = isGhost ? 0x7c3aed : isGate ? 0xc2410c : 0x1e3a8a;
    const accentColor = isGhost ? 0xc084fc : isGate ? 0xf59e0b : 0xd4a359;
    const fillColor = isGhost ? 0xf5f3ff : isGate ? 0xfffbeb : 0xfffdf7;

    // Drop shadow
    g.fillStyle(0x0f172a, 0.26);
    g.fillRoundedRect(cx - 26, cy - 23, 54, 52, 13);

    // Outer calligraphy medallion plaque
    g.fillStyle(fillColor, 1);
    g.lineStyle(3, borderColor, 1);
    g.fillRoundedRect(cx - 27, cy - 26, 54, 52, 13);
    g.strokeRoundedRect(cx - 27, cy - 26, 54, 52, 13);

    // Inner decorative Japanese gold hairline frame
    g.lineStyle(1.4, accentColor, 0.8);
    g.strokeRoundedRect(cx - 23, cy - 22, 46, 44, 9);
  }

  private createSakuraPetals(): void {
    if (this.petalEmitter) {
      this.petalEmitter.destroy();
      this.petalEmitter = null;
    }
    this.petalEmitter = this.add
      .particles(0, 0, 'fx-petal', {
        x: { min: 0, max: LOGICAL_WIDTH + 200 },
        y: -15,
        lifespan: 6800,
        speedX: { min: -48, max: -16 },
        speedY: { min: 22, max: 48 },
        rotate: { min: 0, max: 360 },
        scale: { start: 0.55, end: 0.35 },
        alpha: { start: 0.9, end: 0.2 },
        frequency: 380,
        quantity: 1,
      })
      .setScrollFactor(0)
      .setDepth(25);
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced && this.petalEmitter) {
      this.petalEmitter.destroy();
      this.petalEmitter = null;
    } else if (!reduced && !this.petalEmitter && this.sys.isActive()) {
      this.createSakuraPetals();
    }
  }

  public setMovementFrozen(frozen: boolean): void {
    this.movementFrozen = frozen;
    if (this.player?.body) {
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      body.moves = !frozen;
      if (frozen) {
        body.setVelocity(0, 0);
        this.player.setTexture('koto-idle');
      }
    }
  }

  public setVirtualInput(partial: Partial<VirtualInputState>): void {
    this.virtualInput = { ...this.virtualInput, ...partial };
  }

  public getPlayerPosition(): { x: number; y: number; checkpointX: number; checkpointY: number } {
    return {
      x: Math.round(this.player?.x ?? this.initData.spawnX),
      y: Math.round(this.player?.y ?? this.initData.spawnY),
      checkpointX: this.currentCheckpoint.x,
      checkpointY: this.currentCheckpoint.y,
    };
  }

  public refreshEncounterBadge(encounterId: string, surface: string, isGhost: boolean): void {
    const visual = this.encounterVisuals.get(encounterId);
    if (!visual) return;
    if (isGhost && visual.def.kind === 'enemy') {
      visual.sprite.setTexture('monster-ghost');
    }
    const badgeY =
      visual.def.kind === 'gate' && visual.def.gimmickType === 'torii'
        ? visual.baseY - 94
        : visual.baseY - 56;
    this.drawCharacterBadge(
      visual.badgeBg,
      visual.sprite.x,
      badgeY,
      isGhost,
      visual.def.kind === 'gate',
    );
    visual.badgeBg.setPosition(0, 0);
    visual.badgeText.setPosition(visual.sprite.x, badgeY);
    visual.badgeText.setText(surface);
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
    const ring = this.add.image(x, y, 'fx-shockwave').setScale(0.25).setDepth(27);
    this.tweens.add({
      targets: ring,
      scale: 1.5,
      alpha: 0,
      duration: 340,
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
    onComplete: () => void;
  }): void {
    const visual = this.encounterVisuals.get(params.encounterId);
    if (!visual) {
      params.onComplete();
      return;
    }

    visual.solved = true;
    this.player.setTexture('koto-cast');

    const startX = this.player.x + (this.player.flipX ? -22 : 22);
    const startY = this.player.y - 12;
    const targetX = visual.sprite.x;
    const targetY = visual.sprite.y;

    // Brief brush-tip cast flash
    this.spawnSparkleBurst(startX, startY - 6, 6);

    const orb = this.add.image(startX, startY, 'fx-magic-orb').setScale(0.55).setDepth(20);
    let trail: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
    if (!this.reducedMotion) {
      trail = this.add.particles(0, 0, 'fx-sparkle', {
        follow: orb,
        speed: { min: 10, max: 35 },
        scale: { start: 0.42, end: 0 },
        alpha: { start: 0.95, end: 0 },
        lifespan: 240,
        frequency: 24,
      });
      trail.setDepth(19);
    }

    const duration = this.reducedMotion ? 120 : 270;

    this.tweens.add({
      targets: orb,
      x: targetX,
      y: targetY,
      scale: { from: 0.45, to: 1.05 },
      duration,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        orb.destroy();
        if (trail) {
          trail.stop();
          this.time.delayedCall(280, () => trail?.destroy());
        }

        // Impact shockwave + dual sakura & golden sparkle burst + crisp micro shake
        this.spawnShockwave(targetX, targetY);
        this.spawnSparkleBurst(targetX, targetY, params.comboBonus > 0 ? 22 : 16);
        if (!this.reducedMotion) {
          this.cameras.main.shake(110, params.comboBonus > 0 ? 0.005 : 0.003);
        }

        // Extra celebratory aura around Koto on 3-combo milestone!
        if (params.comboBonus > 0) {
          this.spawnSparkleBurst(this.player.x, this.player.y - 16, 12);
        }

        // Floating reward text
        const bonusTxt = params.comboBonus > 0 ? `\nCOMBO +${params.comboBonus}!` : '';
        const popup = this.add
          .text(
            targetX,
            targetY - 42,
            `${params.surface} = ${params.romaji}\n+${params.points}${bonusTxt}`,
            {
              fontFamily: '"Hiragino Sans", "Noto Sans JP", system-ui, sans-serif',
              fontSize: '21px',
              fontStyle: 'bold',
              align: 'center',
              color: params.comboBonus > 0 ? '#fde047' : '#ffffff',
              stroke: '#172033',
              strokeThickness: 6,
            },
          )
          .setOrigin(0.5)
          .setDepth(30);

        this.tweens.add({
          targets: popup,
          y: targetY - 106,
          alpha: 0,
          duration: 1150,
          ease: 'Cubic.easeOut',
          onComplete: () => popup.destroy(),
        });

        visual.badgeBg.setVisible(false);
        visual.badgeText.setVisible(false);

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
            visual.sprite.setTexture('prop-torii-open');
            if (visual.blocker) {
              visual.blocker.destroy();
            }
          }
          this.time.delayedCall(250, () => {
            this.player.setTexture('koto-idle');
            params.onComplete();
          });
        } else {
          // Playful spin-launch pop defeat animation
          this.tweens.add({
            targets: visual.sprite,
            alpha: 0,
            scale: 0.85,
            y: visual.sprite.y - 34,
            angle: this.reducedMotion ? 0 : 28,
            duration: this.reducedMotion ? 120 : 310,
            ease: 'Back.easeIn',
            onComplete: () => {
              visual.sprite.setVisible(false);
              this.player.setTexture('koto-idle');
              params.onComplete();
            },
          });
        }
      },
    });
  }

  public playWrongAnimation(encounterId: string): void {
    this.player.setTexture('koto-hurt');
    if (!this.reducedMotion) {
      this.cameras.main.shake(150, 0.004);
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
        this.player.setTexture('koto-idle');
      }
    });
  }

  public playGoalCelebration(): void {
    const goal = this.initData.stage.goal;
    if (!goal) return;
    this.spawnShockwave(goal.x, goal.y - 90);
    this.spawnSparkleBurst(goal.x, goal.y - 90, 20);
    if (!this.reducedMotion) {
      this.time.delayedCall(200, () => this.spawnSparkleBurst(goal.x - 50, goal.y - 125, 16));
      this.time.delayedCall(380, () => this.spawnSparkleBurst(goal.x + 50, goal.y - 115, 16));
    }
  }

  private spawnSparkleBurst(x: number, y: number, count = 14): void {
    const n = this.reducedMotion ? Math.min(4, count) : count;
    const emitter = this.add.particles(x, y, 'fx-sparkle', {
      speed: { min: 50, max: 185 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.6, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 540,
      emitting: false,
    });
    emitter.setDepth(28);
    emitter.explode(n);
    this.time.delayedCall(600, () => emitter.destroy());
  }

  public update(time: number, delta: number): void {
    // Multi-layer Parallax Scroll
    const camX = this.cameras.main.scrollX;
    this.cloudsLayer.tilePositionX = camX * 0.1 + time * 0.008;
    this.mountainsLayer.tilePositionX = camX * 0.22;
    this.hillsLayer.tilePositionX = camX * 0.48;

    // Alive world animations (monster gentle patrol + hover, coins & scrolls shimmer)
    if (!this.reducedMotion) {
      for (const visual of this.encounterVisuals.values()) {
        if (!visual.solved && visual.def.kind === 'enemy' && !this.movementFrozen) {
          const offsetX = Math.sin(time * 0.0018 + visual.index * 1.7) * 14;
          const offsetY = Math.sin(time * 0.0048 + visual.index) * 4;
          visual.sprite.x = visual.baseX + offsetX;
          visual.sprite.y = visual.baseY + offsetY;
          const badgeY = visual.baseY - 56 + offsetY * 0.6;
          visual.badgeBg.setPosition(offsetX, offsetY * 0.6);
          visual.badgeText.setPosition(visual.baseX + offsetX, badgeY);
        }
      }
      let cIdx = 0;
      for (const item of this.collectibles.values()) {
        item.sprite.y = item.baseY + Math.sin(time * 0.0045 + cIdx) * 3.5;
        if (item.kind === 'coin') {
          item.sprite.scaleX = 0.42 + Math.sin(time * 0.0055 + cIdx) * 0.09;
        }
        cIdx += 1;
      }
    }

    if (this.movementFrozen) {
      return;
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onFloor = body.blocked.down;

    // Landing dust puff + subtle squash feel
    if (onFloor && !this.wasOnFloor) {
      this.spawnDustPuff(this.player.x, this.player.y + 24, 5);
    }
    this.wasOnFloor = onFloor;

    if (onFloor) {
      this.coyoteTimerMs = 95;
    } else {
      this.coyoteTimerMs = Math.max(0, this.coyoteTimerMs - delta);
    }

    const moveLeft =
      Boolean(this.cursors?.left?.isDown) ||
      Boolean(this.keyA?.isDown) ||
      this.virtualInput.left;
    const moveRight =
      Boolean(this.cursors?.right?.isDown) ||
      Boolean(this.keyD?.isDown) ||
      this.virtualInput.right;

    const jumpHeld =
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

    if (keyboardJumpPressed || virtualJumpJustPressed) {
      this.jumpBufferMs = 115;
    } else {
      this.jumpBufferMs = Math.max(0, this.jumpBufferMs - delta);
    }

    if (moveLeft && !moveRight) {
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

    // Variable jump height (short hop when releasing jump early, Mario-style)
    if (!jumpHeld && body.velocity.y < -260) {
      body.setVelocityY(body.velocity.y * 0.88);
    }

    // Bouncy Festival Taiko Drum Pads!
    for (const pad of this.bouncePads) {
      if (
        time > pad.cooldownUntil &&
        Math.abs(this.player.x - pad.x) < 28 &&
        Math.abs(this.player.y + 22 - pad.y) < 26 &&
        body.velocity.y >= -40
      ) {
        pad.cooldownUntil = time + 280;
        body.setVelocityY(pad.boostVelocity);
        this.spawnSparkleBurst(pad.x, pad.y - 6, 8);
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

    // Player animation frame selection
    if (!onFloor) {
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

    // Collectible pickup (Coins & Secret Word Scrolls)
    for (const [id, item] of this.collectibles.entries()) {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.sprite.x, item.sprite.y);
      if (dist < 40) {
        this.spawnSparkleBurst(item.sprite.x, item.sprite.y, item.kind === 'scroll' ? 16 : 8);
        if (item.kind === 'scroll') {
          this.spawnShockwave(item.sprite.x, item.sprite.y);
        }
        item.sprite.destroy();
        this.collectibles.delete(id);
        this.initData.callbacks.onCollectiblePicked(id, item.kind);
      }
    }

    // Encounter trigger check (160px per spec, grounded so jumps over pits aren't interrupted mid-air)
    if (onFloor) {
      for (const visual of this.encounterVisuals.values()) {
        if (visual.solved) continue;
        const dx = Math.abs(this.player.x - visual.def.x);
        if (dx <= ENCOUNTER_TRIGGER_DIST && this.player.x <= visual.def.x + 36) {
          this.setMovementFrozen(true);
          this.initData.callbacks.onEncounterTriggered(visual.def, visual.index);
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
