const SYLLABLES = new Map(
  [
    'a i u e o:あいうえお', 'ka ki ku ke ko:かきくけこ', 'sa shi su se so:さしすせそ',
    'ta chi tsu te to:たちつてと', 'na ni nu ne no:なにぬねの', 'ha hi fu he ho:はひふへほ',
    'ma mi mu me mo:まみむめも', 'ya yu yo:やゆよ', 'ra ri ru re ro:らりるれろ',
    'wa wo n:わをん', 'ga gi gu ge go:がぎぐげご', 'za ji zu ze zo:ざじずぜぞ',
    'da di du de do:だぢづでど', 'ba bi bu be bo:ばびぶべぼ', 'pa pi pu pe po:ぱぴぷぺぽ',
  ].flatMap((row) => {
    const [roman, kana] = row.split(':');
    return roman!.split(' ').map((reading, index) => [reading, kana![index]!] as const);
  }),
);

const GLIDES: Readonly<Record<string, string>> = {
  ky: 'き', gy: 'ぎ', sh: 'し', j: 'じ', ch: 'ち', ny: 'に', hy: 'ひ', by: 'び',
  py: 'ぴ', my: 'み', ry: 'り',
};
const SMALL_VOWELS: Readonly<Record<string, string>> = { a: 'ゃ', u: 'ゅ', o: 'ょ' };

export function kanaFromRomaji(reading: string): string {
  const pattern = new RegExp(
    `(n')|([bcdfghjkmprstz])(?=\\2|ch)|((?:${Object.keys(GLIDES).join('|')})[auo])|(${[...SYLLABLES.keys()].sort((a, b) => b.length - a.length).join('|')})`,
    'g',
  );
  const syllables = reading.matchAll(pattern);
  let kana = '';
  let next = 0;
  for (const match of syllables) {
    if (match.index !== next) throw new Error(`Unrecognized reading: ${reading}`);
    next += match[0].length;
    const syllable = match[0];
    if (match[1]) kana += 'ん';
    else if (match[2]) kana += 'っ';
    else if (match[3]) kana += GLIDES[syllable.slice(0, -1)]! + SMALL_VOWELS[syllable.slice(-1)]!;
    else {
      const letter = SYLLABLES.get(syllable);
      if (!letter) throw new Error(`Unrecognized reading: ${reading}`);
      kana += letter;
    }
  }
  if (next !== reading.length) throw new Error(`Unrecognized reading: ${reading}`);
  return kana;
}
