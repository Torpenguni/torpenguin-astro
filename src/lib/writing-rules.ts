// House style for articles: no polite endings (ครับ ค่ะ นะคะ จ้า ...) and no paragraph that opens with
// a first-person pronoun (ผม ดิฉัน ฉัน เรา ...). What someone else said, inside quotation marks, is left alone.
export interface Slip { kind: 'end' | 'open'; from: number; to: number; word: string }

// Not "เจ้า": a short ending never follows a vowel that is written before its consonant.
const ENDINGS = /(?:นะ\s?)?(?:ครับผม|ครับ(?:บ+(?![\p{L}\p{M}]))?|ค่ะ|(?<=นะ\s?)คะ(?!แนน|น้า)|(?<![เแโใไ])(?:คะ|จ้า|จ้ะ|จ๊ะ|ฮะ)(?![\p{L}\p{M}\p{N}]))/gu;
/** "จ้า" is also how strong a light, a colour or a taste is (แสงขาวจ้า, จัดจ้าน cut short). */
const BRIGHT = /(?:แสง|แดด|สี|ไฟ|สว่าง|เจิด|จัด)\S{0,8}$/;
const OPENERS = ['กระผม', 'ผม', 'ดิฉัน', 'ฉัน', 'ข้าพเจ้า', 'พวกเรา', 'ทางเรา', 'เรา'];
/** Hair, and a router. */
const NOT_A_PERSON = /^(?:ผม(?:เผ้า|ร่วง|หงอก|ยาว|สั้น|เปีย|ที่(?:ร่วง|หล่น|ตก))|เราเตอร์)/;
const QUOTES: [string, string][] = [['“', '”'], ['"', '"'], ['‘', '’'], ['«', '»']];

/** Marks the characters inside quotation marks. A quote that is not closed runs to the end of the paragraph. */
function quoted(text: string): boolean[] {
  const inside = new Array<boolean>(text.length).fill(false);
  let close = '';
  for (let i = 0; i < text.length; i++) {
    if (close) { inside[i] = true; if (text[i] === close) close = ''; } else {
      const q = QUOTES.find(([open]) => open === text[i]);
      if (q) { close = q[1]; inside[i] = true; }
    }
  }
  return inside;
}

const words = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
/** Is `word` a word of its own here, and not the start of a longer one (เราเตอร์, ฉันท์)? */
function wholeWord(text: string, word: string) {
  if (!words) return true;
  let at = 0;
  for (const s of words.segment(text.slice(0, 60))) { at += s.segment.length; if (at >= word.length) return at === word.length; }
  return at === word.length;
}

/** Every slip in one paragraph, heading, list item or box. `\n` and U+FFFC (a line break) start a new line. */
export function slips(text: string): Slip[] {
  const inside = quoted(text);
  const out: Slip[] = [];
  for (const m of text.matchAll(ENDINGS)) {
    if (inside[m.index!] || (m[0].endsWith('จ้า') && BRIGHT.test(text.slice(0, m.index)))) continue;
    out.push({ kind: 'end', from: m.index!, to: m.index! + m[0].length, word: m[0] });
  }
  let start = 0;
  for (const line of text.split(/[\n\ufffc]/)) {
    const lead = line.match(/^[^\p{L}“"‘«]*/u)![0].length; // spaces, bullets, numbers, emoji
    const rest = line.slice(lead), word = OPENERS.find((w) => rest.startsWith(w));
    if (word && !inside[start + lead] && !NOT_A_PERSON.test(rest) && wholeWord(rest, word)) out.push({ kind: 'open', from: start + lead, to: start + lead + word.length, word });
    start += line.length + 1;
  }
  return out.sort((a, b) => a.from - b.from);
}

/** Words that carry the sentence on, so nothing is needed between them and what came before. */
const GOES_ON = /^(?:ว่า|ที่|เพราะ|ในการ|สำหรับ|หาก|ตาม|จึง|โดย|ก่อน|คือ|ทุกคน|ทุกท่าน)/;
/** The range to replace for an ending, and what to put there: a space when the next word starts a new clause. */
export function cut(text: string, s: Slip): { from: number; to: number; put: string } {
  const gap = (c: string | undefined) => c === undefined || /[\s\ufffc]/.test(c);
  const spaced = s.from > 0 && text[s.from - 1] === ' ';
  if (spaced && gap(text[s.to])) return { from: s.from - 1, to: s.to, put: '' };
  const rest = text.slice(s.to);
  return { from: s.from, to: s.to, put: !spaced && s.from > 0 && /^\p{L}/u.test(rest) && !GOES_ON.test(rest) ? ' ' : '' };
}
export const withoutEndings = (text: string) => slips(text).filter((s) => s.kind === 'end').reverse().reduce((t, s) => { const c = cut(text, s); return t.slice(0, c.from) + c.put + t.slice(c.to); }, text);
