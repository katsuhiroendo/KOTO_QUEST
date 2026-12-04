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
  onCollectiblePicked: (collectibleId: string) => void;
  onCheckpointActivated: (x: number, y: number) => void;
  onPitRespawn: () => void;
  onGoalReached: () => void;
  onJumpSound: () => void;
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
  baseY: number;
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
  private collectibleSprites = new Map<string, Phaser.GameObjects.Image>();
  private checkpointFlags: { x: number; y: number; sprite: Phaser.GameObjects.Image; active: boolean }[] = [];
  private currentCheckpoint = { x: 96, y: 380 };

  private movementFrozen = false;
  private goalTriggered = false;
  private walkAnimTimer = 0;
  private walkFrame = 0;
  private coyoteTimerMs = 0;
  private jumpBufferMs = 0;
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
    this.encounterVisuals.clear();
    this.collectibleSprites.clear();
    this.checkpointFlags = [];
  }

  public create(): void {
    generateGameTextures(this);

    const stage = this.initData.stage;
    const worldW = stage.worldWidth ?? 3840;
    const worldH = stage.worldHeight ?? LOGICAL_HEIGHT;

    this.physics.world.setBounds(0, 0, worldW, worldH + 140);
    this.physics.world.gravity.y = GRAVITY_Y;

    // 1. Multi-layer Parallax Background (Sky -> Clouds -> Sacred Mountain -> Sakura Hills)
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
    waterGraphics.fillStyle(0x38bdf8, 0.72);
    waterGraphics.fillRect(0, 498, worldW, 50);
    waterGraphics.fillStyle(0xbae6fd, 0.55);
    for (let x = 20; x < worldW; x += 90) {
      waterGraphics.fillRoundedRect(x, 508, 42, 5, 3);
    }

    // 2. Scenery Props (Sakura trees & stone lanterns)
    const treePositions = [180, 560, 1210, 1980, 2580, 3150, 3540];
    for (const tx of treePositions) {
      this.add.image(tx, 378, 'prop-sakura-tree').setDepth(-12).setAlpha(0.95);
    }
    const lanternPositions = [260, 1520, 1940, 3220, 3570];
    for (const lx of lanternPositions) {
      this.add.image(lx, 426, 'prop-lantern').setDepth(-8);
    }

    // 3. Terrain & Floating Platforms
    this.platforms = this.physics.add.staticGroup();

    for (const seg of stage.groundSegments ?? []) {
      const tileCount = Math.ceil(seg.width / 64);
      for (let i = 0; i < tileCount; i += 1) {
        const tx = seg.x + i * 64 + 32;
        this.add.image(tx, seg.y + 40, 'tile-ground').setDepth(-2);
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

    // 4. Checkpoints
    for (const cp of stage.checkpoints ?? []) {
      const active = cp.x <= this.currentCheckpoint.x;
      const sprite = this.add
        .image(cp.x, 428, active ? 'prop-checkpoint-active' : 'prop-checkpoint-idle')
        .setDepth(-4);
      this.checkpointFlags.push({ x: cp.x, y: cp.y, sprite, active });
    }

    // 5. Goal Shrine
    if (stage.goal) {
      this.add.image(stage.goal.x, stage.goal.y - 84, 'prop-goal-shrine').setDepth(-3);
    }

    // 6. Player Character (Koto)
    this.player = this.physics.add.sprite(this.initData.spawnX, this.initData.spawnY, 'koto-idle');
    this.player.setDepth(10);
    this.player.setCollideWorldBounds(true);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(26, 48);
    body.setOffset(15, 12);

    this.physics.add.collider(this.player, this.platforms);

    // 7. Encounters (8 Enemies + 2 Gimmick Gates)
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

      const sprite = this.add.image(enc.x, yPos, textureKey).setDepth(6);
      if (solved && enc.kind === 'enemy') {
        sprite.setVisible(false);
      }

      // High-contrast character emblem badge above monster / gate
      const badgeY = enc.kind === 'gate' && enc.gimmickType === 'torii' ? yPos - 94 : yPos - 56;
      const badgeBg = this.add.graphics().setDepth(15);
      this.drawCharacterBadge(badgeBg, enc.x, badgeY, isGhost, enc.kind === 'gate');
      const badgeText = this.add
        .text(enc.x, badgeY, surface, {
          fontFamily: '"Hiragino Sans", "Noto Sans JP", system-ui, sans-serif',
          fontSize: '30px',
          fontStyle: 'bold',
          color: '#1e1b4b',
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
        baseY: yPos,
      };

      if (enc.kind === 'gate' && enc.gimmickType === 'bridge' && enc.bridge && solved) {
        this.spawnBridgeForVisual(visual);
      }

      this.encounterVisuals.set(enc.id, visual);
    });

    // 8. Collectibles (Star Coins)
    for (const c of stage.collectibles ?? []) {
      if (this.initData.callbacks.isCollectibleTaken(c.id)) continue;
      const coin = this.add.image(c.x, c.y, 'item-coin').setDepth(5);
      this.collectibleSprites.set(c.id, coin);
    }

    // 9. Ambient Drifting Sakura Petals
    if (!this.reducedMotion) {
      this.createSakuraPetals();
    }

    // 10. Camera Follow
    this.cameras.main.setBounds(0, 0, worldW, LOGICAL_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12, -90, 20);

    // 11. Keyboard Inputs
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
    const borderColor = isGhost ? 0x7c3aed : isGate ? 0xd97706 : 0x1e3a8a;
    const fillColor = isGhost ? 0xf3e8ff : isGate ? 0xfef3c7 : 0xfffdf7;
    g.fillStyle(0x000000, 0.22);
    g.fillRoundedRect(cx - 25, cy - 23, 52, 50, 12);
    g.fillStyle(fillColor, 1);
    g.lineStyle(3, borderColor, 1);
    g.fillRoundedRect(cx - 26, cy - 26, 52, 50, 12);
    g.strokeRoundedRect(cx - 26, cy - 26, 52, 50, 12);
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
        scale: { start: 1.0, end: 0.65 },
        alpha: { start: 0.9, end: 0.2 },
        frequency: 420,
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
    this.drawCharacterBadge(visual.badgeBg, visual.def.x, badgeY, isGhost, visual.def.kind === 'gate');
    visual.badgeText.setText(surface);
  }

  private spawnBridgeForVisual(visual: ActiveEncounterVisual): void {
    const b = visual.def.bridge;
    if (!b || visual.bridgeObj) return;
    const bridge = this.physics.add
      .staticImage(b.x + b.width / 2, b.y + 12, 'tile-bridge')
      .setDisplaySize(b.width, 30)
      .setDepth(2);
    bridge.refreshBody();
    this.platforms.add(bridge);
    visual.bridgeObj = bridge;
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
    const startY = this.player.y - 10;
    const targetX = visual.sprite.x;
    const targetY = visual.sprite.y;

    const orb = this.add.image(startX, startY, 'fx-magic-orb').setDepth(20);
    const duration = this.reducedMotion ? 120 : 280;

    this.tweens.add({
      targets: orb,
      x: targetX,
      y: targetY,
      scale: { from: 0.7, to: 1.4 },
      duration,
      ease: 'Quad.easeOut',
      onComplete: () => {
        orb.destroy();
        this.spawnSparkleBurst(targetX, targetY);

        // Floating reward text
        const bonusTxt = params.comboBonus > 0 ? ` +${params.comboBonus}` : '';
        const popup = this.add
          .text(targetX, targetY - 40, `${params.surface} = ${params.romaji}\n+${params.points}${bonusTxt}`, {
            fontFamily: '"Hiragino Sans", "Noto Sans JP", system-ui, sans-serif',
            fontSize: '20px',
            fontStyle: 'bold',
            align: 'center',
            color: '#fef08a',
            stroke: '#1e1b4b',
            strokeThickness: 5,
          })
          .setOrigin(0.5)
          .setDepth(30);

        this.tweens.add({
          targets: popup,
          y: targetY - 98,
          alpha: 0,
          duration: 1100,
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
          this.time.delayedCall(260, () => {
            this.player.setTexture('koto-idle');
            params.onComplete();
          });
        } else {
          this.tweens.add({
            targets: visual.sprite,
            alpha: 0,
            scale: 1.45,
            y: visual.sprite.y - 22,
            duration: this.reducedMotion ? 120 : 300,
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
      this.cameras.main.shake(160, 0.004);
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
    this.spawnSparkleBurst(goal.x, goal.y - 90);
    if (!this.reducedMotion) {
      this.time.delayedCall(220, () => this.spawnSparkleBurst(goal.x - 45, goal.y - 120));
      this.time.delayedCall(420, () => this.spawnSparkleBurst(goal.x + 45, goal.y - 110));
    }
  }

  private spawnSparkleBurst(x: number, y: number): void {
    const count = this.reducedMotion ? 4 : 14;
    const emitter = this.add.particles(x, y, 'fx-sparkle', {
      speed: { min: 45, max: 165 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.1, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 520,
      emitting: false,
    });
    emitter.setDepth(28);
    emitter.explode(count);
    this.time.delayedCall(600, () => emitter.destroy());
  }

  public update(time: number, delta: number): void {
    // Parallax background scroll
    const camX = this.cameras.main.scrollX;
    this.cloudsLayer.tilePositionX = camX * 0.1 + time * 0.008;
    this.mountainsLayer.tilePositionX = camX * 0.22;
    this.hillsLayer.tilePositionX = camX * 0.48;

    // Gentle idle animation on unsolved monsters & collectibles
    if (!this.reducedMotion) {
      for (const visual of this.encounterVisuals.values()) {
        if (!visual.solved && visual.def.kind === 'enemy') {
          visual.sprite.y = visual.baseY + Math.sin(time * 0.0045 + visual.index) * 4;
        }
      }
      let coinIdx = 0;
      for (const coin of this.collectibleSprites.values()) {
        coin.scaleX = 0.85 + Math.sin(time * 0.005 + coinIdx) * 0.15;
        coinIdx += 1;
      }
    }

    if (this.movementFrozen) {
      return;
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onFloor = body.blocked.down;

    if (onFloor) {
      this.coyoteTimerMs = 90;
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

    const keyboardJumpPressed =
      (this.cursors?.up ? Phaser.Input.Keyboard.JustDown(this.cursors.up) : false) ||
      (this.keyW ? Phaser.Input.Keyboard.JustDown(this.keyW) : false) ||
      (this.keySpace ? Phaser.Input.Keyboard.JustDown(this.keySpace) : false);
    const virtualJumpJustPressed = this.virtualInput.jump && !this.prevVirtualJump;
    this.prevVirtualJump = this.virtualInput.jump;

    if (keyboardJumpPressed || virtualJumpJustPressed) {
      this.jumpBufferMs = 110;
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
      this.initData.callbacks.onJumpSound();
    }

    // Player animation frame selection
    if (!onFloor) {
      this.player.setTexture('koto-jump');
    } else if (Math.abs(body.velocity.x) > 10) {
      this.walkAnimTimer += delta;
      if (this.walkAnimTimer >= 135) {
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
      this.spawnSparkleBurst(this.currentCheckpoint.x, this.currentCheckpoint.y);
      this.initData.callbacks.onPitRespawn();
      return;
    }

    // Checkpoint activation
    for (const cp of this.checkpointFlags) {
      if (!cp.active && Math.abs(this.player.x - cp.x) < 42) {
        cp.active = true;
        cp.sprite.setTexture('prop-checkpoint-active');
        this.currentCheckpoint = { x: cp.x, y: cp.y };
        this.spawnSparkleBurst(cp.x, cp.y - 20);
        this.initData.callbacks.onCheckpointActivated(cp.x, cp.y);
      }
    }

    // Collectible pickup
    for (const [id, coin] of this.collectibleSprites.entries()) {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, coin.x, coin.y);
      if (dist < 38) {
        this.spawnSparkleBurst(coin.x, coin.y);
        coin.destroy();
        this.collectibleSprites.delete(id);
        this.initData.callbacks.onCollectiblePicked(id);
      }
    }

    // Encounter trigger check (160px per spec, only when safely grounded so jumps over pits aren't interrupted mid-air)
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
      // Reset trigger after a brief grace period if mandatory encounters remain
      this.time.delayedCall(1500, () => {
        if (!this.movementFrozen) {
          this.goalTriggered = false;
        }
      });
    }
  }
}
