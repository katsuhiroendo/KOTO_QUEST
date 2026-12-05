// Romaji follows the school textbook (docs/spec/data-design.md): Hepburn, written as it sounds.
const SYLLABLES: Readonly<Record<string, string>> = Object.fromEntries(
  [
    'あいうえお:a i u e o', 'かきくけこ:ka ki ku ke ko', 'さしすせそ:sa shi su se so',
    'たちつてと:ta chi tsu te to', 'なにぬねの:na ni nu ne no', 'はひふへほ:ha hi fu he ho',
    'まみむめも:ma mi mu me mo', 'やゆよ:ya yu yo', 'らりるれろ:ra ri ru re ro', 'わをん:wa o n',
    'がぎぐげご:ga gi gu ge go', 'ざじずぜぞ:za ji zu ze zo', 'だぢづでど:da ji zu de do',
    'ばびぶべぼ:ba bi bu be bo', 'ぱぴぷぺぽ:pa pi pu pe po',
  ].flatMap((row) => {
    const [kana, roman] = row.split(':');
    return roman!.split(' ').map((reading, index) => [kana![index]!, reading] as const);
  }),
);
const GLIDES: Readonly<Record<string, string>> = { ゃ: 'a', ゅ: 'u', ょ: 'o' };

function toHiragana(text: string): string {
  return text.replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));
}

/**
 * Converts a kana reading to romaji. A hyphen in the reading is kept: it marks the part of an
 * adjective that changes (さむ-い → samu-i), and it stops a long vowel from forming across it.
 */
export function romajiFromKana(reading: string): string {
  let out = '';
  let doubled = false;
  for (const char of toHiragana(reading)) {
    const glide = GLIDES[char];
    if (glide) {
      if (!/[^aeiou]i$/.test(out)) throw new Error(`Unrecognized reading: ${reading}`);
      out = out.replace(/i$/, /(sh|ch|j)i$/.test(out) ? glide : `y${glide}`);
      continue;
    }
    if (char === 'っ') {
      doubled = true;
      continue;
    }
    if (char === '-') {
      out += '-';
      continue;
    }
    if (char === 'ー') {
      out += out.slice(-1);
      continue;
    }
    let syllable = SYLLABLES[char];
    if (!syllable) throw new Error(`Unrecognized reading: ${reading}`);
    // Long vowels are written as they sound: おう → oo, えい → ee.
    if (char === 'う' && out.endsWith('o')) syllable = 'o';
    if (char === 'い' && out.endsWith('e')) syllable = 'e';
    if (doubled) syllable = (syllable.startsWith('ch') ? 't' : syllable[0]!) + syllable;
    doubled = false;
    if (/^[aeiouy]/.test(syllable) && out.endsWith('n')) syllable = `'${syllable}`;
    out += syllable;
  }
  if (doubled) throw new Error(`Unrecognized reading: ${reading}`);
  return out;
}
