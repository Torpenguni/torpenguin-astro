// Torpenguin media — the fixed topic silos.
//
// One post = one category. Ask in this order and stop at the first "yes":
//   1. Is it our own event or announcement?                  → events
//   2. Did it just happen (single piece of news)?            → news
//   3. Is it a direction built from many events or a year?   → trends
//   4. Does an owner / insider tell their own story?         → interviews
//   5. Does it analyse a specific brand?                     → case-studies
//   6. Does it help decide before putting money down?        → feasibility
//   7. Can the reader follow it as steps?                    → how-to
//   8. Is it a way of thinking for owners?                   → mindset
// When a published post changes category, add its old category to
// src/data/category-moves.json and run `node scripts/gen-redirects.mjs`.
//
// Order is fixed and must not be reordered (matches primary nav).
// `slug` drives URLs; `label` is the display label (English by default — flip
// `label` here in one place to switch to Thai). `intent` + `description` are
// used on each Pillar page and as the category meta description.

export interface Category {
  slug: string;
  label: string;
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
    label: 'News',
    intent: 'สดใหม่ ทันเหตุการณ์',
    description:
      'ข่าวธุรกิจอาหารและร้านอาหารที่เพิ่งเกิดขึ้น เราคัดเฉพาะเรื่องที่ส่งผลกับคนทำร้านจริง แล้วเล่าให้เข้าใจเร็วในไม่กี่นาที ถ้าเรื่องไหนต้องวิเคราะห์ยาว เราแยกไปไว้ในหมวด Trends',
  },
  {
    slug: 'case-studies',
    label: 'Case Studies',
    intent: 'ถอดบทเรียนจากของจริง',
    description:
      'ถอดเคสแบรนด์และธุรกิจอาหารที่มีอยู่จริง ทำไมบางร้านโต บางร้านเจ๊ง เรามองย้อนกลับไปดูการตัดสินใจที่สำคัญ เพื่อให้ทุกคนหยิบไปใช้กับร้านตัวเองได้',
  },
  {
    slug: 'trends',
    label: 'Trends',
    intent: 'ทิศทางที่กำลังมา',
    description:
      'เทรนด์ธุรกิจอาหารที่เราสังเคราะห์จากหลายเหตุการณ์รวมกัน ไม่ใช่ข่าวเดี่ยว แต่เป็นภาพใหญ่ที่ช่วยให้ทุกคนมองออกว่าตลาดกำลังเคลื่อนไปทางไหน',
  },
  {
    slug: 'interviews',
    label: 'Interviews',
    intent: 'คุยกับคนตัวจริง',
    description:
      'บทสัมภาษณ์เจ้าของร้านและคนในวงการอาหาร ทั้งวิธีคิดและเส้นทางกว่าจะมาถึงวันนี้ เราถามในสิ่งที่ทุกคนอยากรู้แต่ไม่ค่อยมีใครถาม',
  },
  {
    slug: 'how-to',
    label: 'How-to',
    intent: 'ทำยังไง ลงมือได้จริง',
    description:
      'คู่มือลงมือทำสำหรับคนเปิดร้านแล้ว ตั้งแต่คุมต้นทุน เลือกทำเล จัดการคน วางระบบ ไปจนถึงการตลาด เราเขียนแบบที่เอาไปทำตามได้เลย',
  },
  {
    slug: 'feasibility',
    label: 'Feasibility',
    intent: 'ควรทำไหม ก่อนลงเงิน',
    description:
      'วิเคราะห์ความเป็นไปได้ก่อนตัดสินใจลงทุน เปิดร้านแบบนี้ใช้เงินเท่าไหร่ คืนทุนกี่ปี คุ้มไหม เรากางตัวเลขและความเสี่ยงให้ดูก่อนที่ทุกคนจะควักเงินจริง',
  },
  {
    slug: 'mindset',
    label: 'Mindset',
    intent: 'วิธีคิดของคนทำร้าน',
    description:
      'วิธีคิดและมุมมองสำหรับเจ้าของร้านอาหาร ตั้งแต่การตัดสินใจ การเป็นผู้นำ ไปจนถึงการรับมือวันที่ร้านไม่เป็นอย่างที่คิด อ่านเพื่อทบทวนตัวเองก่อนกลับไปลงมือทำต่อ',
  },
  {
    slug: 'events',
    label: 'กิจกรรม',
    intent: 'งานและประกาศของ Torpenguin',
    description:
      'รวมงานสัมมนา ลงแขก Talk และประกาศความร่วมมือของ Torpenguin ที่ผ่านมา ดูย้อนหลังได้ว่าพวกเราเคยจัดอะไรและไปที่ไหนมาบ้าง',
    secondary: true,
  },
  {
    slug: 'supplier-guides',
    label: 'Supplier Guides',
    intent: 'เลือกซัพพลายเออร์ให้ถูกเจ้า',
    description:
      'คู่มือเลือกซัพพลายเออร์และบริการสำหรับร้านอาหาร ตั้งแต่วัตถุดิบ อุปกรณ์ครัว ไปจนถึงระบบ POS เรากางเกณฑ์ที่ต้องดู คำถามที่ต้องถามก่อนเซ็น และตัวเลือกในตลาด เพื่อให้ทุกคนเลือกเจ้าที่เหมาะกับร้านตัวเอง ไม่ใช่เจ้าที่โฆษณาเยอะที่สุด',
  },
];

export const categoryBySlug = (slug: string): Category | undefined =>
  categories.find((c) => c.slug === slug);

// Posts per page on pillar / archive listings.
export const PAGE_SIZE = 18;
