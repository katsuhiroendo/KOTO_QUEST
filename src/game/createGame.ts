import Phaser from 'phaser';
import {
  GRAVITY_Y,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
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

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
    backgroundColor: '#3ba4e8',
    antialias: true,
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
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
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
