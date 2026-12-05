// Only one tab may write a player's save (docs/spec/data-design.md「複数タブ」).
// The tab holding the Web Lock plays; another tab waits until the player chooses to play there instead.

export type TabClaim = 'owner' | 'busy' | 'unsupported';

const lockNameFor = (saveName: string) => `koto-quest-tab:${saveName}`;

const holdForever = () => new Promise<never>(() => undefined);

/**
 * Tries to become the playing tab. `onLost` runs if another tab takes over later.
 * Resolves 'busy' when another tab is already playing.
 */
export function claimTab(saveName: string, onLost: () => void): Promise<TabClaim> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks) return Promise.resolve('unsupported');
  return new Promise((resolve) => {
    locks
      .request(lockNameFor(saveName), { ifAvailable: true }, (lock) => {
        if (!lock) {
          resolve('busy');
          return undefined;
        }
        resolve('owner');
        return holdForever();
      })
      // Rejected only when another tab steals the lock.
      .catch(() => onLost());
  });
}

/** Takes the lock from the other tab, then reloads so the game starts from the saved state. */
export function takeOverTab(saveName: string): void {
  const locks = navigator.locks;
  void locks.request(lockNameFor(saveName), { steal: true }, () => {
    window.location.reload();
    return holdForever();
  });
}

export interface TabNoticeLabels {
  readonly title: string;
  readonly body: string;
  readonly playHere: string;
}

/** Full-screen notice for a tab that is not playing. */
export function showOtherTabNotice(labels: TabNoticeLabels, onPlayHere: () => void): void {
  if (document.getElementById('other-tab-notice')) return;
  const overlay = document.createElement('div');
  overlay.id = 'other-tab-notice';
  overlay.className = 'other-tab-notice';
  overlay.setAttribute('role', 'alertdialog');
  overlay.setAttribute('aria-labelledby', 'other-tab-title');
  const box = document.createElement('div');
  box.className = 'other-tab-notice__box';
  const title = document.createElement('h2');
  title.id = 'other-tab-title';
  title.textContent = labels.title;
  const body = document.createElement('p');
  body.textContent = labels.body;
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'btn-play-here';
  button.className = 'btn btn-primary';
  button.textContent = labels.playHere;
  button.addEventListener('click', () => {
    button.disabled = true;
    onPlayHere();
  });
  box.append(title, body, button);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  button.focus();
}
