import './styles/main.css';
import { GameController } from './app/GameController';

const requestedBoss = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('boss') : null;
const bossWorld = requestedBoss && /^[1-7]$/.test(requestedBoss) ? Number(requestedBoss) : undefined;
const controller = new GameController(bossWorld);
void controller.boot();
