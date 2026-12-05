import type { Ranking } from '../app/ranking';
import type { I18nService } from './i18n';

const MEDALS = ['🥇', '🥈', '🥉'] as const;

function el(tag: string, className: string, text: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export type RankingState = Ranking | 'loading' | 'offline';

/** Always three rows, so the popup keeps its size while the ranking loads. */
export function renderRanking(
  rows: HTMLElement,
  note: HTMLElement,
  ranking: RankingState,
  i18n: I18nService,
): void {
  const format = new Intl.NumberFormat(i18n.getLanguage());
  const data = typeof ranking === 'string' ? null : ranking;
  rows.replaceChildren(
    ...MEDALS.map((medal, index) => {
      const entry = data?.top3[index];
      const row = document.createElement('li');
      row.className = `ranking-row${entry?.isMe ? ' ranking-row--me' : ''}${entry ? '' : ' ranking-row--empty'}`;
      const player = document.createElement('span');
      player.className = 'ranking-row__player';
      player.append(
        el('strong', 'ranking-row__name', entry?.name ?? (data ? i18n.t('ranking.empty') : '—')),
        el('span', 'ranking-row__stages', entry ? i18n.t('ranking.stages', { count: entry.stages }) : ''),
      );
      row.append(
        el('span', 'ranking-row__medal', `${medal} ${index + 1}`),
        player,
        el('strong', 'ranking-row__score', entry ? format.format(entry.score) : '—'),
      );
      return row;
    }),
  );
  if (!data) note.textContent = i18n.t(`ranking.${ranking as 'loading' | 'offline'}`);
  else if (data.myBest) {
    note.textContent = i18n.t('ranking.myBest', {
      rank: data.myBest.rank,
      score: format.format(data.myBest.score),
    });
  } else note.textContent = i18n.t('ranking.first');
}
