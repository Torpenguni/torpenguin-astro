// Torpenguin media — the fixed topic silos.
//
// Categories follow the question a restaurant owner arrives with, not the content
// format. One post = one category. Ask in this order and stop at the first "yes":
//   1. Is it our own event or announcement?                      → events
//   2. Is it news, or a direction the market is heading in?      → news (trends: format: trend)
//   3. Is it one owner's or one brand's story?                   → case-studies (interviews: format: interview)
//   4. Does it help before opening, buying in or expanding?      → start-business
//   5. Is it about cost, pricing, cash, tax or profit?           → cost-profit
//   6. Is it about getting customers to come, buy or return?     → marketing
//   7. Is it about staff, kitchen, recipes, stock or systems?    → operations
//   8. Is it a way of thinking for owners?                       → mindset
// When a published post changes category, add its old category to
// src/data/category-moves.json and run `node scripts/gen-redirects.mjs`.
//
// Array order = menu order. `slug` drives URLs; `label` is the display label.
// `intent` + `description` are used on each category page and as its meta description.

export interface Category {
  slug: string;
  label: string;
  /** Short English name for the menu and footer. Page titles keep the Thai label for search. */
  menuLabel: string;
  /** One-line search intent — shown small under the pillar H1. */
  intent: string;
  /** 2–3 sentence intro that embeds the category keywords (Voice: ทุกคน/พวกเรา). */
  description: string;
  /** Kept out of the main menu and the homepage "latest" list (footer link only). */
  secondary?: boolean;
}

export const categories: Category[] = [
  {
    slug: 'news',
    label: 'ข่าวและเทรนด์',
    menuLabel: 'News & Trends',
    intent: 'เกิดอะไรขึ้น และตลาดกำลังไปทางไหน',
    description:
      'ข่าวธุรกิจอาหารและร้านอาหารที่ส่งผลกับคนทำร้านจริง พร้อมเทรนด์ที่เราสังเคราะห์จากหลายเหตุการณ์ ให้ทุกคนมองออกว่าตลาดกำลังเคลื่อนไปทางไหน',
  },
  {
    slug: 'start-business',
    label: 'เริ่มต้นธุรกิจ',
    menuLabel: 'Start a Business',
    intent: 'จะเปิดร้าน ต้องรู้อะไรก่อน',
    description:
      'เรื่องที่ต้องคิดก่อนลงเงินเปิดร้านอาหาร ตั้งแต่เลือกทำเล วางงบลงทุน คำนวณจุดคุ้มทุน ออกแบบร้าน ไปจนถึงซื้อแฟรนไชส์และขยายสาขา อ่านให้ครบก่อนควักเงินจริง',
  },
  {
    slug: 'operations',
    label: 'บริหารร้าน',
    menuLabel: 'Operations',
    intent: 'คน ครัว ระบบ จัดการยังไงให้ร้านเดิน',
    description:
      'วิธีบริหารร้านอาหารให้เดินได้ทุกวัน ทั้งหาคนและสอนงาน วางระบบ SOP จัดการสต๊อกและวัตถุดิบ ไปจนถึงสูตรและเทคนิคในครัวที่เอาไปใช้กับร้านได้เลย',
  },
  {
    slug: 'cost-profit',
    label: 'ต้นทุนและกำไร',
    menuLabel: 'Cost & Profit',
    intent: 'ขายดีแล้วทำไมไม่เหลือ',
    description:
      'เรื่องเงินของร้านอาหารแบบเข้าใจง่าย ทั้งคุมต้นทุนวัตถุดิบ ตั้งราคาขาย ดูกระแสเงินสด ทำบัญชี และภาษี เพื่อให้ยอดขายที่ได้มาเหลือเป็นกำไรจริง',
  },
  {
    slug: 'marketing',
    label: 'การตลาด',
    menuLabel: 'Marketing',
    intent: 'ทำยังไงให้คนเข้าร้านและกลับมาอีก',
    description:
      'การตลาดร้านอาหารที่เอาไปใช้ได้จริง ตั้งแต่เข้าใจลูกค้า สร้างแบรนด์ ทำคอนเทนต์ จัดโปรโมชัน ขายเดลิเวอรี ไปจนถึงทำให้ลูกค้ากลับมาซ้ำ',
  },
  {
    slug: 'mindset',
    label: 'แนวคิดเจ้าของร้าน',
    menuLabel: 'Mindset',
    intent: 'วิธีคิดของคนทำร้าน',
    description:
      'วิธีคิดและมุมมองสำหรับเจ้าของร้านอาหาร ตั้งแต่การตัดสินใจ การเป็นผู้นำ ไปจนถึงการรับมือวันที่ร้านไม่เป็นอย่างที่คิด อ่านเพื่อทบทวนตัวเองก่อนกลับไปลงมือทำต่อ',
  },
  {
    slug: 'case-studies',
    label: 'เคสและสัมภาษณ์',
    menuLabel: 'Cases & Interviews',
    intent: 'คนอื่นเขาทำกันยังไง',
    description:
      'ถอดบทเรียนแบรนด์อาหารที่มีอยู่จริง และบทสัมภาษณ์เจ้าของร้านที่เล่าเส้นทางของตัวเอง ทั้งตอนที่โตและตอนที่พลาด เพื่อให้ทุกคนหยิบไปใช้กับร้านตัวเองได้',
  },
  {
    slug: 'events',
    label: 'กิจกรรม',
    menuLabel: 'Events',
    intent: 'งานและประกาศของ Torpenguin',
    description:
      'รวมงานสัมมนา ลงแขก Talk และประกาศความร่วมมือของ Torpenguin ที่ผ่านมา ดูย้อนหลังได้ว่าพวกเราเคยจัดอะไรและไปที่ไหนมาบ้าง',
    secondary: true,
  },
  {
    slug: 'supplier-guides',
    label: 'Supplier Guides',
    menuLabel: 'Supplier Guides',
    intent: 'เลือกซัพพลายเออร์ให้ถูกเจ้า',
    description:
      'คู่มือเลือกซัพพลายเออร์และบริการสำหรับร้านอาหาร ตั้งแต่วัตถุดิบ อุปกรณ์ครัว ไปจนถึงระบบ POS เรากางเกณฑ์ที่ต้องดู คำถามที่ต้องถามก่อนเซ็น และตัวเลือกในตลาด เพื่อให้ทุกคนเลือกเจ้าที่เหมาะกับร้านตัวเอง ไม่ใช่เจ้าที่โฆษณาเยอะที่สุด',
  },
];

export const categoryBySlug = (slug: string): Category | undefined =>
  categories.find((c) => c.slug === slug);

// Posts per page on pillar / archive listings.
export const PAGE_SIZE = 18;
