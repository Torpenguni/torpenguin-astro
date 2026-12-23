// Articles about a store's numbers: what to read next, and what to offer at the end.
// Reading order follows the order an owner needs the answers.
import { tools } from './tools';

export const costPath: { slug: string; label: string }[] = [
  { slug: 'ต้นทุน-ร้านอาหาร-อยากเปิ', label: 'ต้นทุนร้านอาหารมีอะไรบ้าง ควรกี่เปอร์เซ็นต์' },
  { slug: 'fixed-cost-restaurant-business', label: 'Fixed Cost จ่ายเท่าเดิมทุกเดือน คิดยังไง' },
  { slug: 'yield-restaurant', label: 'Yield ต้นทุนจริงหลังตัดแต่งวัตถุดิบ' },
  { slug: 'ตั้งราคาอาหาร', label: 'ตั้งราคาอาหาร 3 ขั้นตอน' },
  { slug: 'สูตรตั้งราคาขาย', label: 'สูตรตั้งราคาขาย 3 แบบ' },
  { slug: 'break-even-point', label: 'จุดคุ้มทุน ต้องขายเท่าไหร่ถึงไม่ขาดทุน' },
  { slug: 'ขยายสาขา', label: 'พร้อมขยายสาขาหรือยัง' },
];

type Offer =
  | { kind: 'file' }
  | { kind: 'link'; title: string; body: string; label: string; href: string };

const file: Offer = { kind: 'file' };
const feasibility: Offer = {
  kind: 'link',
  title: 'ลองใส่ตัวเลขร้านของคุณดู',
  body: '“เจ๊งในกระดาษ” คำนวณให้ว่าร้านที่จะเปิดได้กำไรไหม และคืนทุนเมื่อไหร่',
  label: 'ลองคำนวณฟรี',
  href: 'https://jengnaikradat.com/',
};
const health: Offer = {
  kind: 'link',
  title: 'ร้านแรกแข็งแรงพอหรือยัง',
  body: 'Restaurant Health Check ตรวจสุขภาพธุรกิจร้านอาหาร 5 ด้าน ก่อนตัดสินใจขยาย',
  label: 'ตรวจร้านของฉัน',
  href: 'https://www.restauranthealthcheck.com/',
};

const offers: Record<string, Offer> = {
  'ต้นทุน-ร้านอาหาร-อยากเปิ': file,
  'ต้นทุนร้านอาหาร': file,
  'fixed-cost-restaurant-business': file,
  'yield-restaurant': file,
  'yield-food-cost-restaurant-mistake': file,
  'ตั้งราคาอาหาร': file,
  'สูตรตั้งราคาขาย': file,
  'cogs-restaurant': file,
  'coffee-cost-per-cup': file,
  'gross-profit-vs-net-profit-restaurant-management': file,
  'break-even-point': feasibility,
  'จุดคุ้มทุน': feasibility,
  'เปิดร้านอาหารคืนทุนกี่': feasibility,
  'working-capital-restaurant-startup-costs': feasibility,
  'ขยายสาขา': health,
  'ขยายสาขาร้านอาหาร': health,
  'การขยายสาขา': health,
};

const same = (a: string, b: string) => a.normalize('NFC') === b.normalize('NFC');
export const getOffer = (slug: string): Offer | undefined =>
  Object.entries(offers).find(([s]) => same(s, slug))?.[1];
export const onCostPath = (slug: string) => costPath.some((p) => same(p.slug, slug));
export const isSame = same;
export const costFile = tools.find((t) => t.gate === 'cost-structure')!;
export const COURSE_URL = 'https://restaurantbusinessacademy.co';
