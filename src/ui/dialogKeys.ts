const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), select:not(:disabled)';
/** A key still held or mashed from the game must not decide anything the moment a dialog opens. */
const OPEN_GUARD_MS = 350;

export type ArrowDirection = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Index to move to: left/right step through the order, up/down go to the nearest row. */
export function nextFocusIndex(boxes: readonly Box[], current: number, direction: ArrowDirection): number {
  if (boxes.length === 0) return -1;
  const from = boxes[current];
  if (!from) return 0;
  if (direction === 'ArrowLeft') return (current - 1 + boxes.length) % boxes.length;
  if (direction === 'ArrowRight') return (current + 1) % boxes.length;

  const sign = direction === 'ArrowDown' ? 1 : -1;
  const centerX = from.left + from.width / 2;
  const centerY = from.top + from.height / 2;
  let best = current;
  let bestCost = Number.POSITIVE_INFINITY;
  boxes.forEach((box, index) => {
    const dy = (box.top + box.height / 2 - centerY) * sign;
    if (dy < Math.min(from.height, box.height) / 2) return;
    const cost = dy * 1000 + Math.abs(box.left + box.width / 2 - centerX);
    if (cost < bestCost) {
      best = index;
      bestCost = cost;
    }
  });
  return best;
}

function isArrow(key: string): key is ArrowDirection {
  return key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';
}

/** Cursor keys select, Space/Enter decides. Also keeps the keys away from the game running behind the dialog. */
export function enableDialogKeys(dialog: HTMLDialogElement): void {
  let openedAt = 0;
  new MutationObserver(() => {
    if (dialog.open) openedAt = performance.now();
  }).observe(dialog, { attributes: true, attributeFilter: ['open'] });

  dialog.addEventListener('keydown', (event) => {
    event.stopPropagation();
    const target = event.target instanceof HTMLElement ? event.target : null;

    if (isArrow(event.key)) {
      const isSlider = target instanceof HTMLInputElement && target.type === 'range';
      if (isSlider && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) return;
      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (item) => item.getClientRects().length > 0,
      );
      const index = nextFocusIndex(
        items.map((item) => item.getBoundingClientRect()),
        target ? items.indexOf(target) : -1,
        event.key,
      );
      event.preventDefault();
      items[index]?.focus();
      return;
    }

    if ((event.key === ' ' || event.key === 'Enter') && target instanceof HTMLButtonElement) {
      event.preventDefault();
      if (!event.repeat && performance.now() - openedAt >= OPEN_GUARD_MS) target.click();
    }
  });
  // Firefox clicks a focused button on keyup even when keydown was handled.
  dialog.addEventListener('keyup', (event) => {
    if (event.key === ' ' && event.target instanceof HTMLButtonElement) event.preventDefault();
  });
}
