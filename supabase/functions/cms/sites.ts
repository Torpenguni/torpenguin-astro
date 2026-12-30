// The brands of the back office: who may work on each, and what the AI is told about each one's posts.
// The writing instructions themselves (tone, captions, sample posts) are in the table social_settings, one set per brand: this code is public.
// The screen has its own list of the same brands (src/cms/sites.ts, src/cms/social/site.js). Change both together.
import { Stop, sees, type Member } from './core.ts';
export { sees };

export type Site = 'torpenguin' | 'spoonasia' | 'restech' | 'cafcon';
export const SITES: Site[] = ['torpenguin', 'spoonasia', 'restech', 'cafcon'];
export const isSite = (v: unknown): v is Site => SITES.includes(v as Site);
/** The brand asked for, if this person works on it. No brand means Torpenguin: screens opened before there were four do not say. */
export function siteFor(m: Member, v: unknown): Site {
  const site = v == null || v === '' ? 'torpenguin' : v;
  if (!isSite(site)) throw new Stop('unknown_action');
  if (!sees(m, site)) throw new Stop('not_site', 403);
  return site;
}
/** Where a brand's photos are kept. Torpenguin's sit at the top: they were here first. */
export const folder = (site: string) => (site === 'torpenguin' ? '' : `${site}/`);
/** Is this a photo of this brand? `kind` narrows it to the ones made by AI. */
export const inFolder = (site: string, id: unknown, made = false) => typeof id === 'string' && id.startsWith(folder(site)) && (made ? /^\d{4}-\d{2}\/ai-[\w-]+\.jpg$/ : /^\d{4}-\d{2}\/[\w-]+\.(jpg|png)$/).test(id.slice(folder(site).length));

export interface Look {
  n: string; who: string; reader: string; cats: string[]; about: Record<string, string>;
  ig: string[]; fb: string[]; first: string; spec: Record<string, string>;
  /** Pages an album may have after its cover: with photos, and without. */
  inner: [string[], string[]];
  /** Which layout suits what, for the angles. */
  pick: string; say: string[]; head: string; min: string; word: string; rule?: string; en?: boolean; end?: string;
}
const S3 = '"s": ข้อความเล็ก 3 บรรทัด คั่นด้วย \\n บรรทัดละไม่เกิน 38 ตัวอักษร เป็นข้อมูลจริงที่เสริมหัวข้อ';
const T2 = '"t": หัวข้อ 2 บรรทัด คั่นด้วย \\n บรรทัดละไม่เกิน 18 ตัวอักษร';
const TP: Record<string, string> = {
  bar: `{${T2}, ${S3}, "src": ที่มาของตัวเลขสั้น ๆ หรือ "", "ph":[รูป]}`,
  white: `{${T2}, ${S3}, "ph":[รูป]}`,
  split: `{${T2}, ${S3}, "ph":[รูปซ้ายบน, รูปขวาล่าง]}`,
  point: `{"num": เลขข้อหรือ "", ${T2}, ${S3}, "ph":[รูป]}`,
  text: `{"t": ประโยคเดียวแบ่ง 2–3 บรรทัดสั้น บรรทัดละไม่เกิน 14 ตัวอักษร, "s": 3–4 บรรทัดสั้น บรรทัดละไม่เกิน 22 ตัวอักษร, "tor": true ถ้าเป็นความเห็นของต่อเพนกวิน}`,
  visual: `{"t": หัวข้อบรรทัดเดียวไม่เกิน 20 ตัวอักษร, "hd": "หัวซ้าย | หัวขวา" ภาษาอังกฤษตัวใหญ่สั้น ๆ, "rows": ["ชื่อรายการ | ค่า"] ไม่เกิน 6 รายการ, "tot": "บรรทัดรวม | ค่า หรือ ?", "b": ข้อสรุปบรรทัดเดียวไม่เกิน 32 ตัวอักษร, ${S3}}`,
  clip: `{"p0","p1","p2": คำพูดสำคัญช่องละ 1 ประโยค แบ่ง 2 บรรทัดด้วย \\n บรรทัดละไม่เกิน 15 ตัวอักษร ต้องมาจากคำพูดจริง, ${S3}, "ph":[รูป 3 รูป]}`,
  quote: `{"q": คำพูดจริงจากเรื่องที่ให้ ใส่ “ ” แบ่ง 3–4 บรรทัดด้วย \\n บรรทัดละไม่เกิน 32 ตัวอักษร ครอบวลีสำคัญด้วย **, "n": ชื่อคนพูด, "r": ตำแหน่ง, "ph":[รูป]}`,
  list: `{"t": หัวข้อ 1–2 บรรทัด บรรทัดละไม่เกิน 14 ตัวอักษร, "rows": ["ตัวเลข | คืออะไร"] ไม่เกิน 5 ข้อ หรือ ["หัวข้อ | คำอธิบาย"] ไม่เกิน 4 ข้อ หรือ ["ข้อความ"] ไม่เกิน 9 ข้อ, "src": ที่มา หรือ ""}`,
  slip: `{"num": เลขข้อ, "t": ชื่อตัวเลข, "st": คำอธิบายสั้น, "rows": ["รายการ | ค่า"] 2–3 รายการ, "tot": "ผลลัพธ์ | ค่า", "tag": "ตัวเลขสมมติ" ถ้าเป็นตัวอย่าง, ${S3}}`,
  fbcover: `{"t": หัวข้อ 2 บรรทัด บรรทัดละไม่เกิน 20 ตัวอักษร, "s": 2 บรรทัด, "ph":[รูป]}`,
  fbbrand: `{"t": หัวข้อ 2 บรรทัด บรรทัดละไม่เกิน 20 ตัวอักษร, "s": 2 บรรทัด, "ph":[รูปร้าน, รูปโลโก้]}`,
};
const PHOTOS = '{"ph":[ลำดับรูปที่จะลง]}';

// The three other brands: thin first line, bold second line. ** makes words bold, == puts a colour bar behind one phrase.
const MARK = 'ครอบคำสำคัญด้วย ** ได้ และครอบวลีที่คนต้องจำด้วย == ได้ไม่เกิน 1 วลี';
const t2 = (n: number, l = 2) => `"t": หัวข้อ ${l} บรรทัด คั่นด้วย \\n บรรทัดละไม่เกิน ${n} ตัวอักษร บรรทัดแรกเป็นตัวบาง บรรทัดหลังเป็นตัวหนาที่เป็นใจความ`;
const s3 = (n = 44, l = 3) => `"s": ${l} บรรทัด คั่นด้วย \\n บรรทัดละไม่เกิน ${n} ตัวอักษร ${MARK}`;
const SRC = '"src": "ที่มา: ชื่อแหล่งและวันที่" หรือ "" ถ้าไม่มีตัวเลขหรือข้ออ้าง';
const RS: Record<string, string> = {
  'rs-photo': `{${t2(20)}, ${s3()}, ${SRC}, "ph":[รูป]}`,
  'rs-big': `{"big": ตัวเลขเดียวที่ต้องจำ ไม่เกิน 6 ตัวอักษร พร้อมหน่วยสั้น ๆ เช่น 25%, ${t2(24)}, ${s3()}, ${SRC}, "ph":[รูป]}`,
  'rs-spec': `{${t2(22)}, "rows": ["ชื่อ | รายละเอียดสั้น | ค่า"] 2–4 แถว ใส่ * หน้าชื่อแถวที่เป็นคำตอบ 1 แถว, "g": "y" ถ้าค่าเป็นตัวเลขหน่วยเดียวกันและเทียบเป็นแท่งได้, ${s3()}, ${SRC}}`,
  'rs-price': `{${t2(18)}, "date": ช่วงวันที่ของราคา เช่น 21–25 ธ.ค. 2569, "rows": ["ชื่อ | หน่วย | ราคา | ขึ้น 2 หรือ ลง 0.20 หรือ ทรงตัว"] ไม่เกิน 5 แถว, ${s3()}, ${SRC}}`,
  'rs-parts': `{${t2(20)}, "rows": ["หัวข้อสั้น | คำอธิบายไม่เกิน 18 ตัวอักษร"] 2–3 จุด, ${s3(44, 2)}, ${SRC}, "ph":[รูปสินค้าพื้นเรียบ]}`,
  'rs-ask': `{${t2(22)}, "rows": [คำถามหรือเงื่อนไข ข้อละไม่เกิน 34 ตัวอักษร] 3–4 ข้อ, ${s3()}, ${SRC}}`,
  'rs-mid': `{${t2(20)}, ${s3(42, 4)}, ${SRC}, "ph":[รูป]}`,
  'rs-quote': `{"q": คำพูดจริงคำต่อคำจากเรื่อง ใส่ “ ” แบ่ง 3–5 บรรทัดด้วย \\n บรรทัดละไม่เกิน 26 ตัวอักษร, "n": ชื่อคนพูด, "r": ตำแหน่งและบริษัท, ${SRC}, "ph":[รูปคนพูด]}`,
  'rs-qa': `{${t2(16)}, "r": ชื่อและตำแหน่งคนตอบ 2 บรรทัด, "rows": ["คำถาม | คำตอบ"] 3 ข้อ คำถามไม่เกิน 32 ตัวอักษร คำตอบไม่เกิน 70 ตัวอักษร, ${SRC}, "ph":[รูปคนตอบ]}`,
  'rs-steps': `{${t2(20)}, "rows": ["ทำอะไร | ทำอย่างไร"] 3–4 ขั้นเรียงตามลำดับที่ทำจริง ส่วนแรกไม่เกิน 26 ตัวอักษร ส่วนหลังไม่เกิน 60 ตัวอักษร, "s": 1–2 บรรทัด ข้อควรระวังหรือผลที่ได้ ${MARK} หรือ "", ${SRC}, "ph":[รูปมือกำลังทำ วัตถุดิบ หรือเครื่อง]}`,
  'rs-fix': `{${t2(22)}, "rows": ["สิ่งที่มักทำผิด | วิธีที่ถูก | เหตุผลสั้น ๆ"] 2–3 ข้อ สองส่วนแรกไม่เกิน 36 ตัวอักษร เหตุผลไม่เกิน 52 ตัวอักษร, "s": 1–2 บรรทัด ${MARK} หรือ "", ${SRC}}`,
  'rs-check': `{${t2(20)}, "rows": ["สิ่งที่ต้องเช็ก | ทำไม"] 2–3 ข้อ แต่ละส่วนไม่เกิน 40 ตัวอักษร, ${SRC}, "ph":[รูป]}`,
};
const CF: Record<string, string> = {
  'cf-story': `{${t2(18)}, "s": 3–4 บรรทัด คั่นด้วย \\n บรรทัดละไม่เกิน 46 ตัวอักษร ${MARK}, "src": ที่มา หรือ "", "ph":[รูป]}`,
  'cf-person': `{${t2(16, 3)}, ${s3(46, 4)}, "ph":[รูปคน]}`,
  'cf-price': `{${t2(18)}, "rows": ["ราคา | คืออะไร | ปริมาณ"] 3–5 จุด เรียงจากบนลงล่างของแก้ว, "s": 2 บรรทัด สรุปต้นทุนรวมและเหลือเท่าไร ${MARK}, "src": ที่มา หรือ "", "ph":[รูปเมนูพื้นเรียบ]}`,
  'cf-label': `{${t2(18)}, "big": ตัวเลขสรุป ไม่เกิน 4 ตัวอักษร, "rows": ["รายการ | ตัวเลข"] 2–4 แถว ใส่ * หน้าแถวสุดท้ายที่เป็นคำตอบ, "s": 1–2 บรรทัด บอกเงื่อนไขและที่มา, "cap2": "ข้อความซ้าย | ข้อความขวา" สรุปสั้น ๆ}`,
  'cf-ask': `{${t2(22)}, "rows": [คำถาม ข้อละไม่เกิน 34 ตัวอักษร] 3–4 ข้อ, ${s3(46)}}`,
  'cf-half': `{"q": คำพูดจริงคำต่อคำ แบ่ง 2–4 บรรทัดด้วย \\n บรรทัดละไม่เกิน 22 ตัวอักษร ครอบวลีสำคัญด้วย **, "n": ชื่อคนพูดหรือชื่อร้าน, ${s3(46)}, "ph":[รูปคนพูดหรือร้าน]}`,
  'cf-bars': `{"q": คำพูดจริงคำต่อคำ ใส่ “ ” แบ่ง 3–5 บรรทัดด้วย \\n บรรทัดละไม่เกิน 18 ตัวอักษร, "n": ชื่อคนพูดและชื่อร้าน, "ph":[รูปคนพูด]}`,
  'cf-big': `{"t": 2 บรรทัดสั้น บรรทัดละไม่เกิน 12 ตัวอักษร นำเข้าตัวเลข, "big": ตัวเลข ไม่เกิน 6 ตัวอักษร, "tag": หน่วยหรือคำสั้นในวงกลม ไม่เกิน 7 ตัวอักษร, "rows": ["ของที่ใช้ | ใช้ทำอะไร"] 2 แถว, ${s3(46, 4)}, "ph":[รูปเจ้าของร้าน]}`,
  'cf-lap': `{"t": หัวข้อ 3 บรรทัด คั่นด้วย \\n บรรทัดละไม่เกิน 16 ตัวอักษร บรรทัดสุดท้ายเป็นส่วนขยายในวงเล็บ, "r": ชื่อร้านและย่าน, "ph":[รูป]}`,
  'cf-front': `{"t": หัวข้อ 2–3 บรรทัด คั่นด้วย \\n บรรทัดละไม่เกิน 17 ตัวอักษร, "r": คำนำสั้น ๆ เหนือหัวข้อ, "s": ประโยคชวนอ่านต่อสั้น ๆ ไม่เกิน 22 ตัวอักษร, "ph":[รูปพื้นหลัง, รูปคนไดคัต]}`,
};
const st = (n = 2) => `"s": ${n} short lines separated by \\n, max 56 characters each, ending with the source ("Source: …") and, when there is a photo, its credit ("Photo: …")`;
const tt = (n: number, l: string) => `"t": headline, ${l} lines separated by \\n, max ${n} characters each`;
const SA: Record<string, string> = {
  'sa-stat': `{"big": the one number, max 5 characters, ${tt(24, '1–2')}, "rows": ["label | value"] 2–4 bars, largest or most important first, ${st()}}`,
  'sa-place': `{${tt(17, '2–3')}, "rows": ["label | value"] 0–2 price tags, label max 16 characters, ${st()}, "ph":[photo]}`,
  'sa-file': `{"t": name of the project or brand, 1–2 lines, max 20 characters each, "rows": ["field | fact"] 3–4 rows such as Where, Rail, Price level, Opened, ${st()}, "ph":[photo]}`,
  'sa-open': `{${tt(18, '2–3')}, ${st()}, "ph":[photo]}`,
  'sa-rank': `{${tt(18, '2–3')}, "rows": ["name | number"] 3–5 rows, highest first, ${st()}}`,
  'sa-types': `{${tt(16, '2–3')}, "rows": ["number | label"] exactly 3 rows, in this order: large mall, community mall, mixed-use, ${st()}}`,
  'sa-shift': `{"was": the old status, one word, "now": the new status, one word, "rows": ["year"] 3–5 years, the last one is the change, ${tt(20, '2–3')}, ${st()}}`,
  'sa-sign': `{${tt(14, '2–3')}, "doc": name of the document, max 26 characters, "q": the clause as a question, 2 lines separated by \\n, max 28 characters each, ${st()}}`,
};
const kinds = (o: Record<string, string>) => Object.keys(o);
const bare = (o: Record<string, string>) => kinds(o).filter((k) => !o[k].includes('"ph"'));

export const LOOKS: Record<Site, Look> = {
  torpenguin: {
    n: 'Torpenguin', who: 'สื่อไทยสำหรับคนทำร้านอาหาร', reader: 'เจ้าของร้าน', end: 'คนทำร้าน', cats: ['news', 'interview', 'knowledge', 'case study', 'event', 'good tables'],
    about: { 'good tables': 'เรื่องของร้านที่ดีต่อคนอื่น เช่น พนักงาน เกษตรกร ชุมชน ลูกค้ากลุ่มที่ถูกมองข้าม หรือสิ่งแวดล้อม ต้องบอกให้ได้ว่าร้านดีกับใคร ทำอะไรจริง และเห็นผลอย่างไรตามข้อมูลในเรื่อง เล่าจากสิ่งที่ร้านทำ ไม่ใช้คำชมลอย ๆ อย่าง ร้านน้ำดี หรือ ใจบุญ พูดถึงต้นทุนหรือข้อแลกเปลี่ยนที่ร้านยอมรับถ้ามีในเรื่อง และชวนให้คนทำร้านเห็นว่าอะไรที่เริ่มทำได้เอง ถ้าไม่มีหลักฐานของผลลัพธ์ ให้ถามกลับ ห้ามสรุปเอง' },
    ig: ['bar', 'white', 'split', 'text', 'visual', 'clip', 'quote', 'list'], fb: ['fbcover', 'fbbrand', 'fbphotos'], first: 'bar', spec: { ...TP, fbphotos: PHOTOS }, inner: [['point', 'list', 'quote', 'visual', 'slip'], ['text', 'list', 'visual', 'slip']],
    pick: 'bar หรือ white (รูปเดียวมีหัวข้อ), split (เทียบ 2 ภาพ), text (ประโยคเดียวชวนคิด), visual (ใบเสร็จตัวเลข), list (ตัวเลขหรือข้อ ๆ), quote (เฉพาะเมื่อเรื่องมีคำพูดจริง)', min: 'bar white split text visual list quote (quote เฉพาะเมื่อมีคำพูดจริง)', say: ['quote'],
    head: 'แต่ละแบบ 2 บรรทัดคั่นด้วย \\n บรรทัดละไม่เกิน 18 ตัวอักษร', word: 'the white word "torpenguin" and brand logos are set there later. Do not write that word yourself',
  },
  spoonasia: {
    n: 'SpoonAsia', who: 'an English-language publication on Thailand’s food business, read by foreign brands and investors who may enter the market (สื่อภาษาอังกฤษเรื่องธุรกิจอาหารในไทย)', reader: 'แบรนด์หรือนักลงทุนต่างชาติ', cats: ['Market data', 'Locations', 'Entry playbook', 'Operators & deals', 'Brand entry'],
    about: { 'Market data': 'one figure a newcomer must know, with who measured it and when', Locations: 'a mall, district or project and what it means for a food brand', 'Entry playbook': 'what to settle before entering Thailand: contracts, licences, formats', 'Operators & deals': 'who runs which brands, and what changed hands', 'Brand entry': 'a foreign brand that opened, or announced it will open, in Thailand' },
    ig: kinds(SA), fb: [...kinds(SA), 'fbphotos'], first: 'sa-stat', spec: { ...SA, fbphotos: PHOTOS }, inner: [kinds(SA), bare(SA)],
    pick: 'sa-stat (ตัวเลขเดียวกับแท่ง), sa-place (รูปทำเลกับราคา), sa-file (แฟ้มโครงการหรือแบรนด์), sa-open (แบรนด์เปิดใหม่), sa-rank (จัดอันดับ), sa-types (เทียบอาคาร 3 แบบ), sa-shift (สถานะเปลี่ยนตามปี), sa-sign (ข้อสัญญาที่ต้องอ่าน)', min: 'sa-stat sa-place sa-file sa-open sa-rank sa-types sa-shift sa-sign', say: [],
    head: 'each 2–3 lines separated by \\n, max 18 characters a line, in English', word: 'the white word "SpoonAsia" is set there later. Do not write that word yourself', en: true,
    rule: 'Everything that readers see (heads, pages, captions) is in English: plain, factual business English, sentence case, no hype and no exclamation marks. Every figure names its source and period. Amounts in baht also show US dollars only if the story gives them. "ask" is in Thai, for the staff.',
  },
  restech: {
    n: 'Restech', who: 'สื่อไทยเรื่องเทคโนโลยี อุปกรณ์ และวัตถุดิบสำหรับคนทำร้านอาหารที่กำลังเลือกซื้อของ', reader: 'เจ้าของร้านและคนคุมครัว', cats: ['World Tech', 'Know-how', 'Ingredient Tips', 'Machine Tips', 'Thai Supply', 'Supplier Talk', 'Interview', 'Review'],
    about: { 'World Tech': 'ของใหม่ในร้านอาหารทั่วโลก ต้องจบด้วยเรื่องที่ร้านไทยเอาไปใช้หรือระวังได้', 'Know-how': 'วิธีเลือกซื้อ และวิธีคิดความคุ้มของอุปกรณ์กับวัตถุดิบ', 'Ingredient Tips': 'เทคนิคจัดการวัตถุดิบในครัวจริง ตั้งแต่รับของ เก็บ ละลาย ตัดแต่ง ยืดอายุ จนถึงลดของเสีย บอกเป็นขั้นตอนที่พนักงานทำตามได้', 'Machine Tips': 'เทคนิคใช้เครื่องและเทคโนโลยีในร้านให้คุ้ม การตั้งค่า การดูแล การล้าง และวิธีใช้ผิดที่พบบ่อย บอกเป็นขั้นตอนที่พนักงานทำตามได้', 'Thai Supply': 'ข่าวอุปกรณ์ วัตถุดิบ ราคา และกฎที่กระทบต้นทุนร้านในไทย', 'Supplier Talk': 'ซัพพลายเออร์เล่าเบื้องหลังสินค้า ตัวเลขจากผู้ขายต้องบอกว่ามาจากผู้ขาย', Interview: 'สัมภาษณ์เจ้าของบริษัท food service ไม่ใช่เจ้าของร้านอาหาร', Review: 'ต้องได้ลองจริง ถ้าเรื่องไม่บอกว่าได้ลอง ให้ใช้คำว่า แกะสเปก' },
    ig: kinds(RS), fb: [...kinds(RS), 'fbphotos'], first: 'rs-photo', spec: { ...RS, fbphotos: PHOTOS }, inner: [kinds(RS), bare(RS)],
    pick: 'rs-photo (รูปเต็ม หัวข้อล่าง), rs-big (ตัวเลขใหญ่บนรูป), rs-spec (เทียบสเปกหรือต้นทุน), rs-price (ตารางราคา), rs-parts (ภาพชี้จุดสินค้า), rs-ask (คำถาม 4 ข้อ), rs-mid (เล่าเรื่องมีรูปกลาง), rs-quote (เฉพาะเมื่อเรื่องมีคำพูดจริง), rs-qa (ถามตอบจากสัมภาษณ์), rs-check (เช็กลิสต์ก่อนซื้อ), rs-steps (ขั้นตอนทำตามได้ 3–4 ขั้น), rs-fix (ที่มักทำผิดกับวิธีที่ถูก)', min: `${kinds(RS).join(' ')} (rs-quote และ rs-qa เฉพาะเมื่อมีคำพูดจริง)`, say: ['rs-quote', 'rs-qa'],
    head: 'แต่ละแบบ 2 บรรทัดคั่นด้วย \\n บรรทัดละไม่เกิน 20 ตัวอักษร', word: 'the white Restech logo is set there later. Do not write that word yourself',
    rule: 'ตัวเลขทุกตัวต้องมีที่มาและวันที่ใน src ตัวเลขจากผู้ขายต้องเขียนว่ามาจากผู้ขาย ถ้าเรื่องบอกว่าได้เงินหรือได้ของฟรี ต้องมีคำว่า สปอนเซอร์ ใน src ของหน้าแรก ข่าวต่างประเทศต้องมีหน้าหรือประโยคที่บอกว่าร้านไทยใช้หรือระวังอะไรได้ หมวด Ingredient Tips และ Machine Tips: อุณหภูมิ เวลา อายุการเก็บ และค่าที่ตั้งเครื่อง ใช้ได้เฉพาะที่มีในเรื่องพร้อมที่มา เช่น หน่วยงานด้านอาหารหรือคู่มือของรุ่นนั้น ถ้าไม่มีให้ถามกลับใน ask ห้ามเติมเอง และห้ามแนะนำให้ถอดหรือข้ามอุปกรณ์นิรภัยของเครื่อง',
  },
  cafcon: {
    n: 'Cafcon', who: 'สื่อไทยเรื่องคาเฟ่ สำหรับคนมีคาเฟ่และคนกำลังจะเปิด', reader: 'คนมีคาเฟ่หรือกำลังจะเปิด', cats: ['เรื่องของร้าน', 'ร้านใหม่', 'Cafe 101', 'คำพูดเจ้าของร้าน', 'งาน Cafcon'],
    about: { 'เรื่องของร้าน': 'เล่าผ่านเจ้าของร้านคนจริง จุดเปลี่ยนและวิธีคิด', 'ร้านใหม่': 'ร้านเปิดใหม่หรือแบรนด์ต่างชาติเข้าไทย คอนเซปต์และเมนูแรก', 'Cafe 101': 'ต้นทุนต่อแก้ว จุดคุ้มทุน ตั้งราคา แฟรนไชส์ ทำเล', 'คำพูดเจ้าของร้าน': 'ประโยคเดียวจากบทสัมภาษณ์จริง', 'งาน Cafcon': 'วันงาน หัวข้อสัมมนา บัตร และบูธ ใช้เฉพาะข้อมูลที่ยืนยันแล้วในเรื่อง' },
    ig: kinds(CF), fb: [...kinds(CF), 'fbphotos'], first: 'cf-story', spec: { ...CF, fbphotos: PHOTOS }, inner: [kinds(CF).filter((k) => k !== 'cf-front'), bare(CF)],
    pick: 'cf-story (รูปเต็ม หัวข้อสั้น), cf-person (คนกับวงแหวน), cf-price (แยกต้นทุนหนึ่งแก้ว), cf-label (ตารางต้นทุน), cf-ask (คำถาม 4 ข้อ), cf-half หรือ cf-bars (เฉพาะเมื่อเรื่องมีคำพูดจริง), cf-big (ตัวเลขใหญ่กับเจ้าของร้าน), cf-lap (หัวข้อยาว 3 บรรทัด)', min: `${kinds(CF).filter((k) => k !== 'cf-front').join(' ')} (cf-half และ cf-bars เฉพาะเมื่อมีคำพูดจริง)`, say: ['cf-half', 'cf-bars'],
    head: 'แต่ละแบบ 2 บรรทัดคั่นด้วย \\n บรรทัดละไม่เกิน 18 ตัวอักษร', word: 'the white Cafcon logo is set there later. Do not write that word yourself',
  },
};
