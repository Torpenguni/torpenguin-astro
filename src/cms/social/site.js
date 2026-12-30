// What a post looks like for each brand: its categories, layouts, tips and examples. The drawing itself is in render.js (Torpenguin) and brand/*.js.
import { KINDS, SEC } from './render.js';
import * as spoonasia from './brand/spoonasia.js';
import * as restech from './brand/restech.js';
import * as cafcon from './brand/cafcon.js';
import { SAMPLE, SAMPLE_NP } from './sample.js';

const P = { spoonasia, restech, cafcon };
const START = ['มีข่าวมาให้ อยากได้มุมเล่า', 'มีแค่หัวข้อ ช่วยคิดต่อ'];
const OWN = {
  torpenguin: {
    cats: ['news', 'interview', 'knowledge', 'case study', 'event', 'good tables'], ig: ['bar', 'white', 'split', 'text', 'visual', 'clip', 'quote', 'list'], fb: ['fbcover', 'fbbrand', 'fbphotos'], first: 'bar', cover: 'bar',
    inner: n => (n ? ['point', 'white', 'bar', 'quote'] : []).concat('text', 'list', 'visual', 'slip'), blank: 'point',
    tip: { news: ['bar', 'list', 'quote'], interview: ['bar', 'white', 'quote'], knowledge: ['text', 'visual', 'list'], 'case study': ['split', 'bar', 'list'], event: ['white', 'bar', 'list'], 'good tables': ['white', 'quote', 'split'] },
    hint: { 'good tables': 'ร้านที่ดีต่อคนอื่น เล่าให้ครบว่าดีกับใคร ทำอะไรจริง และเห็นผลอย่างไร เช่น พนักงาน เกษตรกร ชุมชน หรือสิ่งแวดล้อม' },
    start: [...START, 'อยากเล่าร้านที่ดีต่อคนอื่น'], shelf: true, sample: SAMPLE, noPhoto: SAMPLE_NP, cap: { ig: [60, 120], fb: [150, 300] }, note: 'ทุกแบบใช้สีของหมวด',
  },
  spoonasia: {
    en: true, first: 'sa-stat', cover: 'sa-place', blank: 'sa-stat', note: 'พื้นขาว ตัวเลขแดง ภาษาอังกฤษทั้งหมด ใช้แดงคำเดียวหรือตัวเลขเดียวต่อโพสต์', cap: { ig: [50, 110], fb: [90, 200] },
    tip: { 'Market data': ['sa-stat', 'sa-rank'], Locations: ['sa-place', 'sa-file', 'sa-types'], 'Entry playbook': ['sa-sign', 'sa-types', 'sa-stat'], 'Operators & deals': ['sa-shift', 'sa-rank'], 'Brand entry': ['sa-open', 'sa-file'] },
    hint: { 'Market data': 'ตัวเลขเดียวที่คนต่างชาติต้องรู้ ต้องมีแหล่งข้อมูลและช่วงเวลา', Locations: 'ห้าง ย่าน หรือโครงการ รูปทุกรูปต้องมีเครดิต', 'Entry playbook': 'สิ่งที่ต้องรู้ก่อนเข้าตลาดไทย เช่น สัญญา ใบอนุญาต รูปแบบร้าน', 'Operators & deals': 'ใครบริหารแบรนด์อะไร และดีลที่เปลี่ยนมือ', 'Brand entry': 'แบรนด์ต่างชาติที่เปิดหรือประกาศเปิดในไทย' },
    start: [...START, 'มีตัวเลขตลาด อยากทำโพสต์เดียว'], shelf: false,
    sample: { cat: 'Market data', photos: [], brief: `ตัวอย่างสมมติไว้ลองระบบ ไม่ใช่ข้อมูลจริง
ร้านอาหารในไทยคาดว่าโต 3% ในปีหน้า คาเฟ่และบาร์โต 3.8% ร้านบริการจำกัดโต 2.7% ร้านเต็มรูปแบบโต 2.0%
ที่มา: แหล่งข้อมูลสมมติ` },
  },
  restech: {
    first: 'rs-photo', cover: 'rs-photo', blank: 'rs-photo', note: 'กรมท่าและส้ม ฟอนต์ Prompt บางคู่หนา ทุกตัวเลขมีที่มาและวันที่', cap: { ig: [60, 120], fb: [120, 260] },
    tip: { 'World Tech': ['rs-photo', 'rs-ask'], 'Know-how': ['rs-spec', 'rs-parts', 'rs-big'], 'Ingredient Tips': ['rs-steps', 'rs-fix', 'rs-photo'], 'Machine Tips': ['rs-fix', 'rs-steps', 'rs-parts'], 'Thai Supply': ['rs-price', 'rs-big'], 'Supplier Talk': ['rs-mid', 'rs-photo'], Interview: ['rs-photo', 'rs-quote', 'rs-qa'], Review: ['rs-parts', 'rs-spec', 'rs-check'] },
    hint: { 'World Tech': 'ของใหม่ในร้านอาหารทั่วโลก ต้องจบด้วยเรื่องที่ร้านไทยเอาไปใช้หรือระวังได้', 'Know-how': 'วิธีเลือกซื้อ และคิดความคุ้มของอุปกรณ์กับวัตถุดิบ', 'Ingredient Tips': 'รับของ เก็บ ละลาย ตัดแต่ง ยืดอายุ และลดของเสีย เรื่องอุณหภูมิและเวลาต้องมีที่มา', 'Machine Tips': 'ใช้เครื่องให้คุ้ม ตั้งค่า ดูแล ล้าง และวิธีใช้ผิดที่ทำให้เครื่องพัง อ้างคู่มือรุ่นนั้นเสมอ', 'Thai Supply': 'ราคา ข่าว และกฎที่กระทบต้นทุนร้านในไทย ใส่วันที่เสมอ', 'Supplier Talk': 'ซัพพลายเออร์เล่าเบื้องหลังสินค้า ถ้าได้เงินต้องเขียนว่าสปอนเซอร์ในภาพ', Interview: 'เจ้าของบริษัท food service เท่านั้น เจ้าของร้านอาหารให้ไปลง Torpenguin', Review: 'ต้องได้ลองจริง ถ้ายังไม่ได้ลองให้เขียนว่า แกะสเปก' },
    start: [...START, 'มีบทสัมภาษณ์เจ้าของบริษัท', 'มีเทคนิคจัดการวัตถุดิบ', 'มีวิธีใช้เครื่องให้คุ้ม'], shelf: false,
    sample: { cat: 'Know-how', photos: [], brief: `ตัวอย่างสมมติไว้ลองระบบ ไม่ใช่ข้อมูลจริง
ร้านหนึ่งเทียบเตาแก๊สกับเตาไฟฟ้า ค่าความร้อนที่เข้าอาหารจริง เตาแก๊ส 6.2 บาทต่อหน่วย เตาไฟฟ้า 4.9 บาทต่อหน่วย ยังไม่รวมค่าเตาและค่าเดินไฟ
ที่มา: ตัวเลขสมมติ` },
  },
  cafcon: {
    first: 'cf-story', cover: 'cf-story', blank: 'cf-story', note: 'คนและร้านจริงเป็นตัวเอก IBM Plex Sans Thai บางคู่หนา น้ำเงินเหลืองใช้แค่จุดเน้น', cap: { ig: [60, 120], fb: [120, 260] },
    tip: { 'เรื่องของร้าน': ['cf-story', 'cf-lap', 'cf-big'], 'ร้านใหม่': ['cf-story', 'cf-lap'], 'Cafe 101': ['cf-label', 'cf-price', 'cf-ask'], 'คำพูดเจ้าของร้าน': ['cf-half', 'cf-bars'], 'งาน Cafcon': ['cf-person', 'cf-story'] },
    hint: { 'เรื่องของร้าน': 'คนเปลี่ยนอาชีพ รุ่นลูกรับช่วง เปิดร้านหลังเกษียณ เล่าจากคนจริง', 'ร้านใหม่': 'ร้านเปิดใหม่หรือแบรนด์ต่างชาติเข้าไทย', 'Cafe 101': 'ต้นทุนต่อแก้ว จุดคุ้มทุน ตั้งราคา แฟรนไชส์ ทำเล', 'คำพูดเจ้าของร้าน': 'ประโยคเดียวจากบทสัมภาษณ์จริง', 'งาน Cafcon': 'ลงเฉพาะ 1–2 เดือนก่อนวันงาน' },
    start: [...START, 'มีเรื่องเจ้าของคาเฟ่มาเล่า'], shelf: false,
    sample: { cat: 'Cafe 101', photos: [], brief: `ตัวอย่างสมมติไว้ลองระบบ ไม่ใช่ข้อมูลจริง
กาแฟแก้วละ 60 บาท ต้นทุนวัตถุดิบ 20 บาท แบ่งเป็นช็อตกาแฟ น้ำ น้ำแข็ง 15 บาท และแก้ว 5 บาท เหลือ 40 บาทไว้จ่ายค่าเช่าและค่าแรง
ที่มา: ตัวเลขสมมติ` },
  },
};
const LOGO = import.meta.glob('./brand/*.{svg,webp}', { eager: true, query: '?url', import: 'default' });
for (const [id, p] of Object.entries(P)) {
  const ig = Object.keys(p.KINDS), s = OWN[id];
  Object.assign(s, { cats: Object.keys(p.CATS), ig, fb: [...ig, 'fbphotos'], same: true, inner: n => ig.filter(k => n || !p.KINDS[k].ph), noPhoto: s.sample, logo: { light: LOGO[`./brand/${id}-light.webp`] || LOGO[`./brand/${id}-light.svg`], dark: LOGO[`./brand/${id}-dark.webp`] || LOGO[`./brand/${id}-dark.svg`] } });
}
for (const [id, s] of Object.entries(OWN)) s.id = id;
export const rules = id => OWN[id] || OWN.torpenguin;
export const colours = id => Object.fromEntries(rules(id).cats.map(c => [c, SEC[c]]));
/** The layouts a post of this brand may use, for the AI's suggestions too. */
export const fits = (id, k) => rules(id).ig.includes(k) && !!KINDS[k];
