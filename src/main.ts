import './styles/main.css';
import { openJlsSession, takeLaunchParams } from './app/jlsGate';
import { isUiLanguage } from './ui/i18n';
import { showJlsGate } from './ui/jlsGateView';

async function main(): Promise<void> {
  const launch = takeLaunchParams();
  // The development server runs without JLS; every production build requires a ticket.
  const session = await openJlsSession(launch.ticket);
  if (!import.meta.env.DEV && !session) {
    await showJlsGate(launch.lang);
    return;
  }

  const requestedBoss = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('boss') : null;
  const bossWorld = requestedBoss && /^[1-7]$/.test(requestedBoss) ? Number(requestedBoss) : undefined;
  const { GameController } = await import('./app/GameController');
  const controller = new GameController({
    ...(bossWorld === undefined ? {} : { bossWorld }),
    ...(isUiLanguage(launch.lang) ? { launchLanguage: launch.lang } : {}),
    ...(session ? { session } : {}),
  });
  await controller.boot();
}

void main();
