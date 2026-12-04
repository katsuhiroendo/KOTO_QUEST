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

  private giantTreesLayer!: Phaser.GameObjects.TileSprite;
  private midHillsLayer!: Phaser.GameObjects.TileSprite;
  private godRaysLayer!: Phaser.GameObjects.Image;
  private fgSilhouetteLayer!: Phaser.GameObjects.TileSprite;
  private petalEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private lightMoteEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  // Priority 3: Rotating Luminous Arcane Magic Target Rings & Combat Background Dimmer
  private targetRingOuter: Phaser.GameObjects.Image | null = null;
  private targetRingInner: Phaser.GameObjects.Image | null = null;
  private combatDimmer: Phaser.GameObjects.Rectangle | null = null;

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
    this.targetRingOuter = null;
    this.targetRingInner = null;
  }

  public preload(): void {
    if (!this.textures.exists('art-world01-sky')) {
      this.load.image('art-world01-sky', './assets/art/backgrounds/world01/sky.webp');
    }
    if (!this.textures.exists('art-player-hero')) {
      this.load.image('art-player-hero', './assets/art/characters/player/player-idle.png');
    }
    if (!this.textures.exists('art-enemy-slime')) {
      this.load.image('art-enemy-slime', './assets/art/characters/enemies/slime-grass.png');
    }
    if (!this.textures.exists('art-enemy-ghost')) {
      this.load.image('art-enemy-ghost', './assets/art/characters/enemies/memory-ghost.png');
    }
  }

  public create(): void {
    generateGameTextures(this);

    const stage = this.initData.stage;
    const worldW = stage.worldWidth ?? 3840;
    const worldH = stage.worldHeight ?? LOGICAL_HEIGHT;

    this.physics.world.setBounds(0, 0, worldW, worldH + 140);
    this.physics.world.gravity.y = GRAVITY_Y;

    // 1. Multi-layer Japanese Pastel Parallax (Priority 2)
    // Layer 0: Bespoke Pastel Peach-Pink Dawn Sky & Distant Misty Mountains (WebP)
    const skyKey = this.textures.exists('art-world01-sky') ? 'art-world01-sky' : 'bg-sky-fallback';
    this.add
      .image(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, skyKey)
      .setDisplaySize(LOGICAL_WIDTH, LOGICAL_HEIGHT)
      .setScrollFactor(0)
      .setDepth(-40);

    // Layer 1: Diagonal Golden Sunlit God-Rays (Reference 2 additive lighting)
    this.godRaysLayer = this.add
      .image(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, 'fx-godrays')
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.75)
      .setDepth(-32);

    // Layer 2: Muted Olive-Sepia Giant Forest Grove (single unified alpha -> zero overlapping seams!)
    this.giantTreesLayer = this.add
      .tileSprite(LOGICAL_WIDTH / 2, 265, LOGICAL_WIDTH, 420, 'bg-giant-trees')
      .setScrollFactor(0)
      .setAlpha(0.54)
      .setDepth(-26);

    // Layer 3: Soft Pastel Misty Meadow Mid-Hills
    this.midHillsLayer = this.add
      .tileSprite(LOGICAL_WIDTH / 2, 385, LOGICAL_WIDTH, 220, 'bg-meadow-mid')
      .setScrollFactor(0)
      .setDepth(-20);

    // Shimmering river water under gaps (extended down to cover combat camera pan)
    const waterGraphics = this.add.graphics().setDepth(-15);
    waterGraphics.fillStyle(0x0284c7, 0.78);
    waterGraphics.fillRect(0, 496, worldW, 56);
    waterGraphics.fillStyle(0x03537d, 0.94);
    waterGraphics.fillRect(0, 548, worldW, 130);
    waterGraphics.fillStyle(0xfef3c7, 0.52);
    for (let x = 20; x < worldW; x += 84) {
      waterGraphics.fillRoundedRect(x, 506, 44, 4, 2);
      waterGraphics.fillRoundedRect(x + 28, 518, 30, 3, 2);
    }

    // 2. Living Japanese Village & Sakura Scenery Props (Reference 1 storytelling)
    const hutPositions = [110, 2020];
    for (const hx of hutPositions) {
      this.add.image(hx, 392, 'prop-wooden-hut').setScale(0.5).setDepth(-11);
    }
    const fencePositions = [245, 1490, 2260, 3220];
    for (const fx of fencePositions) {
      this.add.image(fx, 434, 'prop-village-fence').setScale(0.5).setDepth(-9);
    }
    const polePositions = [800, 1895, 2945];
    for (const px of polePositions) {
      this.add.image(px, 396, 'prop-shrine-poles').setScale(0.5).setDepth(-13);
    }
    const treePositions = [220, 610, 1220, 2130, 2610, 3170, 3530];
    for (const tx of treePositions) {
      this.add.image(tx, 372, 'prop-sakura-tree').setScale(0.5).setDepth(-10).setAlpha(0.98);
    }
    const lanternPositions = [310, 1555, 1950, 3260, 3575];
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
      // Seamless deep-earth skirt below ground tiles for combat camera pan
      this.add
        .rectangle(seg.x + seg.width / 2, seg.y + 146, seg.width, 144, 0x26140f, 1)
        .setDepth(-3);
      this.add
        .rectangle(seg.x + seg.width / 2, seg.y + 188, seg.width, 72, 0x1a0d0a, 1)
        .setDepth(-3);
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

    // 5. Checkpoints & Goal Shrine
    for (const cp of stage.checkpoints ?? []) {
      const active = cp.x <= this.currentCheckpoint.x;
      const sprite = this.add
        .image(cp.x, 428, active ? 'prop-checkpoint-active' : 'prop-checkpoint-idle')
        .setScale(0.5)
        .setDepth(-4);
      this.checkpointFlags.push({ x: cp.x, y: cp.y, sprite, active });
    }
    if (stage.goal) {
      this.add.image(stage.goal.x, stage.goal.y - 84, 'prop-goal-shrine').setScale(0.5).setDepth(-3);
    }

    // 6. Player Character (Hand-Painted KOTO TRAVELER, decoupled physics hitbox per KQ-ART-001 3.2)
    const useHandPaintedHero = this.textures.exists('art-player-hero');
    this.player = this.physics.add
      .sprite(
        this.initData.spawnX,
        this.initData.spawnY,
        useHandPaintedHero ? 'art-player-hero' : 'koto-idle',
      )
      .setScale(useHandPaintedHero ? 0.42 : 0.5);
    this.player.setDepth(10);
    this.player.setCollideWorldBounds(true);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (useHandPaintedHero) {
      // 192x192 feet-anchored sprite scaled 0.42 -> decoupled compact gameplay hitbox
      body.setSize(68, 146);
      body.setOffset(62, 34);
    } else {
      body.setSize(52, 96);
      body.setOffset(30, 24);
    }
    this.physics.add.collider(this.player, this.platforms);

    // 7. Encounters (8 Enemies + 2 Gimmick Gates)
    const encounters = stage.encounters ?? [];
    encounters.forEach((enc, index) => {
      const solved = this.initData.callbacks.isEncounterSolved(enc.id);
      const { surface, isGhost } = this.initData.callbacks.getSurfaceForEncounter(enc, index);

      let textureKey: string;
      let spriteScale = 0.5;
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
        textureKey = this.textures.exists('art-enemy-ghost') ? 'art-enemy-ghost' : 'monster-ghost';
        spriteScale = this.textures.exists('art-enemy-ghost') ? 0.48 : 0.5;
      } else if (enc.spriteType === 'slime' && this.textures.exists('art-enemy-slime')) {
        textureKey = 'art-enemy-slime';
        spriteScale = 0.42;
      } else if (enc.spriteType === 'sakura' && this.textures.exists('art-enemy-slime')) {
        textureKey = 'art-enemy-slime';
        spriteScale = 0.42;
      } else {
        textureKey = `monster-${enc.spriteType ?? 'slime'}`;
      }

      const sprite = this.add.image(enc.x, yPos, textureKey).setScale(spriteScale).setDepth(6);
      if (enc.kind === 'enemy' && enc.spriteType === 'sakura' && textureKey === 'art-enemy-slime') {
        sprite.setTint(0xfbcfe8);
      }
      if (isGhost) {
        sprite.setAlpha(0.94);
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
      const texKey = kind === 'scroll' ? 'item-scroll' : 'item-coin';
      const sprite = this.add.image(c.x, c.y, texKey).setScale(0.5).setDepth(5);
      this.collectibles.set(c.id, { id: c.id, kind, sprite, baseY: c.y });
    }

    // 9. Priority 2: Foreground Silhouette Grass Layer (scrolls faster than camera for 2.5D depth!)
    this.fgSilhouetteLayer = this.add
      .tileSprite(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT - 36, LOGICAL_WIDTH, 130, 'fg-silhouette-grass')
      .setScrollFactor(0)
      .setDepth(35)
      .setAlpha(0.88);

    // 10. Priority 3: Combat Dimming Veil (Section 3.3 & 9.2) & Rotating Arcane Target Rings
    this.combatDimmer = this.add
      .rectangle(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, LOGICAL_WIDTH + 60, LOGICAL_HEIGHT + 60, 0x1f2430, 0)
      .setScrollFactor(0)
      .setDepth(4);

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

    // 12. Camera Follow (extra lower bound allows gentle upward framing during bottom Combat Deck!)
    this.cameras.main.setBounds(0, 0, worldW, LOGICAL_HEIGHT + 92);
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

  private drawCharacterBadge(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    isGhost: boolean,
    isGate: boolean,
  ): void {
    g.clear();
    const borderColor = isGhost ? 0x0ea5e9 : isGate ? 0xc2410c : 0x92400e;
    const accentColor = isGhost ? 0x7dd3fc : isGate ? 0xfacc15 : 0xd4a359;
    const fillColor = isGhost ? 0xf0f9ff : isGate ? 0xfffbeb : 0xfffdf5;

    g.fillStyle(0x0f172a, 0.3);
    g.fillRoundedRect(cx - 26, cy - 23, 54, 52, 13);
    g.fillStyle(fillColor, 0.98);
    g.lineStyle(3, borderColor, 1);
    g.fillRoundedRect(cx - 27, cy - 26, 54, 52, 13);
    g.strokeRoundedRect(cx - 27, cy - 26, 54, 52, 13);
    g.lineStyle(1.4, accentColor, 0.9);
    g.strokeRoundedRect(cx - 23, cy - 22, 46, 44, 9);
  }

  private createAmbientParticles(): void {
    this.destroyAmbientParticles();
    this.petalEmitter = this.add
      .particles(0, 0, 'fx-petal', {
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
      .particles(0, 0, 'fx-sparkle', {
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

  public showTargetRingsForEncounter(encounterId: string): void {
    const visual = this.encounterVisuals.get(encounterId);
    if (!visual || !this.targetRingOuter || !this.targetRingInner) return;

    const tx = visual.sprite.x;
    const ty = visual.sprite.y;
    this.targetRingOuter.setPosition(tx, ty).setVisible(true).setAlpha(0.95).setScale(0.2);
    this.targetRingInner.setPosition(tx, ty).setVisible(true).setAlpha(0.9).setScale(0.2);

    this.tweens.add({
      targets: [this.targetRingOuter, this.targetRingInner],
      scale: visual.def.kind === 'gate' ? 0.78 : 0.62,
      duration: this.reducedMotion ? 80 : 240,
      ease: 'Back.easeOut',
    });

    // Subtle atmospheric combat dimming + gentle camera focus zoom (Design Guide 3.3 & 9.2)
    if (this.combatDimmer) {
      this.tweens.add({
        targets: this.combatDimmer,
        fillAlpha: 0.34,
        duration: this.reducedMotion ? 60 : 220,
      });
    }
    if (!this.reducedMotion) {
      this.cameras.main.zoomTo(1.04, 240, 'Sine.easeOut');
    }
    this.cameras.main.setFollowOffset(-90, 75);
  }

  public hideTargetRings(): void {
    this.targetRingOuter?.setVisible(false);
    this.targetRingInner?.setVisible(false);
    if (this.combatDimmer) {
      this.tweens.add({
        targets: this.combatDimmer,
        fillAlpha: 0,
        duration: this.reducedMotion ? 60 : 220,
      });
    }
    if (this.cameras?.main) {
      this.cameras.main.setFollowOffset(-90, 170);
      if (!this.reducedMotion) {
        this.cameras.main.zoomTo(1, 240, 'Sine.easeOut');
      }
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
      visual.sprite.setScale(useArtGhost ? 0.48 : 0.5);
      visual.sprite.setAlpha(0.94);
      visual.ghostAura?.setAlpha(0.6);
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
    onComplete: () => void;
  }): void {
    const visual = this.encounterVisuals.get(params.encounterId);
    if (!visual) {
      this.hideTargetRings();
      params.onComplete();
      return;
    }

    visual.solved = true;
    if (this.textures.exists('art-player-hero')) {
      this.player.setAngle(this.player.flipX ? 8 : -8);
      this.tweens.add({
        targets: this.player,
        scaleY: 0.46,
        scaleX: 0.39,
        yoyo: true,
        duration: 180,
      });
    } else {
      this.player.setTexture('koto-cast');
    }

    const startX = this.player.x + (this.player.flipX ? -22 : 22);
    const startY = this.player.y - 12;
    const targetX = visual.sprite.x;
    const targetY = visual.sprite.y;

    // 1. Additive luminous cast charge bloom at Koto's calligraphy brush tip
    const castFlare = this.add
      .image(startX, startY - 6, 'fx-bloom-burst')
      .setScale(0.2)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(22);
    this.tweens.add({
      targets: castFlare,
      scale: 0.65,
      alpha: 0,
      duration: 240,
      onComplete: () => castFlare.destroy(),
    });

    // 2. Luminous additive Calligraphy Magic Orb + sparkling trail
    const orb = this.add
      .image(startX, startY, 'fx-magic-orb')
      .setScale(0.6)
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
            onComplete: () => this.hideTargetRings(),
          });
        } else {
          this.hideTargetRings();
        }

        // 4. Blazing additive bloom flash + calligraphy slash arc + double shockwave + sparkle burst
        const bloom = this.add
          .image(targetX, targetY, 'fx-bloom-burst')
          .setScale(0.35)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(29);
        this.tweens.add({
          targets: bloom,
          scale: params.comboBonus > 0 ? 1.55 : 1.2,
          alpha: 0,
          duration: 380,
          ease: 'Cubic.easeOut',
          onComplete: () => bloom.destroy(),
        });

        if (!this.reducedMotion) {
          const slash = this.add
            .image(targetX, targetY, 'fx-slash-arc')
            .setScale(0.5)
            .setRotation(-0.4)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(29);
          this.tweens.add({
            targets: slash,
            scale: 1.15,
            rotation: 0.7,
            alpha: 0,
            duration: 300,
            ease: 'Quad.easeOut',
            onComplete: () => slash.destroy(),
          });
        }

        this.spawnShockwave(targetX, targetY);
        this.spawnSparkleBurst(targetX, targetY, params.comboBonus > 0 ? 24 : 18);
        if (!this.reducedMotion) {
          this.cameras.main.shake(120, params.comboBonus > 0 ? 0.0055 : 0.0032);
        }

        if (params.comboBonus > 0) {
          this.spawnSparkleBurst(this.player.x, this.player.y - 16, 14);
        }

        // Floating reward callout
        const bonusTxt = params.comboBonus > 0 ? `\n✦ COMBO +${params.comboBonus}!` : '';
        const popup = this.add
          .text(
            targetX,
            targetY - 46,
            `${params.surface} = ${params.romaji}\n+${params.points}${bonusTxt}`,
            {
              fontFamily: '"Hiragino Sans", "Noto Sans JP", system-ui, sans-serif',
              fontSize: '22px',
              fontStyle: 'bold',
              align: 'center',
              color: params.comboBonus > 0 ? '#fde047' : '#ffffff',
              stroke: '#172033',
              strokeThickness: 6,
            },
          )
          .setOrigin(0.5)
          .setDepth(32);

        this.tweens.add({
          targets: popup,
          y: targetY - 112,
          alpha: 0,
          duration: 1150,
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
            visual.sprite.setTexture('prop-torii-open');
            if (visual.blocker) {
              visual.blocker.destroy();
            }
          }
          this.time.delayedCall(250, () => {
            this.resetPlayerPose();
            params.onComplete();
          });
        } else {
          this.tweens.add({
            targets: visual.sprite,
            alpha: 0,
            scale: 0.9,
            y: visual.sprite.y - 38,
            angle: this.reducedMotion ? 0 : 28,
            duration: this.reducedMotion ? 120 : 320,
            ease: 'Back.easeIn',
            onComplete: () => {
              visual.sprite.setVisible(false);
              this.resetPlayerPose();
              params.onComplete();
            },
          });
        }
      },
    });
  }

  public playWrongAnimation(encounterId: string): void {
    if (this.textures.exists('art-player-hero')) {
      this.player.setTint(0xf2b2aa);
      this.player.setAngle(this.player.flipX ? -10 : 10);
    } else {
      this.player.setTexture('koto-hurt');
    }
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
      this.player.setScale(0.42);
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

  public update(time: number, delta: number): void {
    // Multi-layer Parallax + Foreground 2.5D depth (1.28x!)
    const camX = this.cameras.main.scrollX;
    this.giantTreesLayer.tilePositionX = camX * 0.34;
    this.midHillsLayer.tilePositionX = camX * 0.56;
    this.fgSilhouetteLayer.tilePositionX = camX * 1.28;

    // Gentle sunlit god-ray shimmer
    if (!this.reducedMotion) {
      this.godRaysLayer.setAlpha(0.65 + Math.sin(time * 0.0012) * 0.14);
    }

    // Counter-rotating luminous Arcane Magic Target Rings during encounter!
    if (this.targetRingOuter?.visible && this.targetRingInner?.visible && !this.reducedMotion) {
      this.targetRingOuter.rotation += delta * 0.0014;
      this.targetRingInner.rotation -= delta * 0.0022;
    }

    // Alive world animations (monster patrol + ghost pulse + collectibles)
    if (!this.reducedMotion) {
      for (const visual of this.encounterVisuals.values()) {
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

    // Player animation frames / procedural squash-and-stretch motion
    if (this.textures.exists('art-player-hero')) {
      if (!onFloor) {
        this.player.setScale(0.39, 0.45);
        this.player.setAngle(this.player.flipX ? -6 : 6);
      } else if (Math.abs(body.velocity.x) > 10) {
        const stride = Math.sin(time * 0.018);
        this.player.setScale(0.42 + Math.abs(stride) * 0.015, 0.42 - Math.abs(stride) * 0.02);
        this.player.setAngle(stride * 4.5);
      } else {
        const breath = Math.sin(time * 0.004) * 0.012;
        this.player.setScale(0.42 - breath * 0.5, 0.42 + breath);
        this.player.setAngle(0);
      }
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
        this.spawnSparkleBurst(item.sprite.x, item.sprite.y, item.kind === 'scroll' ? 18 : 8);
        if (item.kind === 'scroll') {
          this.spawnShockwave(item.sprite.x, item.sprite.y);
        }
        item.sprite.destroy();
        this.collectibles.delete(id);
        this.initData.callbacks.onCollectiblePicked(id, item.kind);
      }
    }

    // Encounter trigger check (grounded only)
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
