import Phaser from 'phaser';
import {
  GRAVITY_Y,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  RENDER_SCALE,
  StageScene,
  type StageSceneInitData,
} from './StageScene';

export function createPhaserGame(
  parent: HTMLElement,
  initData: StageSceneInitData,
  onSceneReady: (scene: StageScene) => void,
): Phaser.Game {
  const stageScene = new StageScene();
  stageScene.setReadyCallback(() => onSceneReady(stageScene));

  const renderWidth = LOGICAL_WIDTH * RENDER_SCALE;
  const renderHeight = LOGICAL_HEIGHT * RENDER_SCALE;

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: renderWidth,
    height: renderHeight,
    backgroundColor: '#3ba4e8',
    antialias: true,
    render: {
      antialias: true,
      antialiasGL: true,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: GRAVITY_Y },
        debug: false,
      },
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: renderWidth,
      height: renderHeight,
    },
    scene: [],
    audio: {
      noAudio: true, // Audio is managed by dedicated Web Audio AudioManager
    },
  });

  game.events.once(Phaser.Core.Events.READY, () => {
    game.scene.add('StageScene', stageScene, true, initData);
  });

  return game;
}
