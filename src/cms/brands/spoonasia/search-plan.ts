// The content plan behind "แผนเนื้อหา" in /admin: what readers in each country search for, and which piece answers it.
// Numbers: Google Keyword Planner, average searches a month over 12 months, read on 24 December 2026.
// null = Google reports too few to show a number. Check again every 6 months.
export type Market = 'singapore' | 'malaysia' | 'japan' | 'south-korea';
export interface Topic {
  id: string;
  /** 1 = write first. */
  rank: 1 | 2 | 3;
  lang: 'en' | 'ja' | 'ko';
  markets: Market[];
  section: 'news' | 'analysis';
  topic: string;
  slug: string;
  /** The question the article answers, in the reader's language. */
  question: string;
  /** The same in Thai, for the team. */
  th: string;
  searches: { market: Market; term: string; n: number | null }[];
  /** Why it matters, or what to watch out for. */
  note: string;
  /** A page we already have on this subject: link to it, do not repeat it. */
  page?: string;
}
export const CHECKED = '2026-12-24';

const sg = (term: string, n: number | null) => ({ market: 'singapore' as const, term, n });
const my = (term: string, n: number | null) => ({ market: 'malaysia' as const, term, n });
const jp = (term: string, n: number | null) => ({ market: 'japan' as const, term, n });
const kr = (term: string, n: number | null) => ({ market: 'south-korea' as const, term, n });
const EN: Market[] = ['singapore', 'malaysia'];

export const PLAN: Topic[] = [
  // ---- English: Singapore and Malaysia ----
  { id: 'foreign-ownership', rank: 1, lang: 'en', markets: EN, section: 'analysis', topic: 'market-entry', slug: 'foreign-ownership-restaurant-thailand',
    question: 'How much of a Thai restaurant can a foreigner own?', th: 'ต่างชาติถือหุ้นร้านอาหารในไทยได้แค่ไหน',
    searches: [sg('foreign business act thailand', 30), my('foreign business act thailand', 10), sg('foreign ownership thailand', 10)],
    note: 'คำถามแรกของทั้งคนขยายแบรนด์และนักลงทุน ให้ทนายตรวจก่อนลง' },
  { id: 'open-restaurant', rank: 1, lang: 'en', markets: EN, section: 'analysis', topic: 'market-entry', slug: 'open-restaurant-thailand-foreign-brand',
    question: 'How does a foreign brand open a restaurant in Thailand?', th: 'แบรนด์ต่างชาติเปิดร้านอาหารในไทยต้องทำอะไรบ้าง',
    searches: [sg('open restaurant in thailand', 10), my('open restaurant in thailand', 10), sg('starting a business in thailand', 10)],
    note: 'คนค้นน้อยแต่ใกล้ตัดสินใจ ใช้เป็นหน้าหลักที่ลิงก์ไปเรื่องกฎหมาย ทำเล และค่าแรง' },
  { id: 'staff-cost', rank: 1, lang: 'en', markets: EN, section: 'analysis', topic: 'unit-economics', slug: 'thailand-minimum-wage-restaurant-staff-cost',
    question: 'What does restaurant staff cost in Thailand?', th: 'ค่าแรงขั้นต่ำและต้นทุนพนักงานร้านอาหารในไทย',
    searches: [sg('thailand minimum wage', 140), my('thailand minimum wage', 170)],
    note: 'ค่าแรงเปลี่ยนได้ทุกปี ใส่วันที่ของตัวเลขและกลับมาแก้ทุกครั้งที่ประกาศใหม่' },
  { id: 'boi', rank: 1, lang: 'en', markets: EN, section: 'analysis', topic: 'investment', slug: 'thailand-boi-restaurant-food-business',
    question: 'Does Thailand’s BOI support restaurants and food businesses?', th: 'BOI ส่งเสริมธุรกิจร้านอาหารและอาหารหรือไม่',
    searches: [sg('thailand boi', 260), my('thailand boi', 90)],
    note: 'คนค้นส่วนใหญ่มองหาทุกอุตสาหกรรม ตอบให้ชัดว่าร้านอาหารได้หรือไม่ได้ ใช้เอกสาร BOI เท่านั้น' },
  { id: 'thaifex', rank: 1, lang: 'en', markets: EN, section: 'news', topic: 'Events', slug: 'thaifex-2027-guide-restaurant-brands',
    question: 'Is THAIFEX 2027 worth the trip for a restaurant brand or supplier?', th: 'THAIFEX 2027 คุ้มไหมสำหรับแบรนด์ร้านอาหารและซัพพลายเออร์',
    searches: [sg('thaifex', 210), my('thaifex', 260)],
    note: 'งานจัด 25–29 พ.ค. 2027 ควรขึ้นเว็บก่อนอย่างน้อย 3 เดือน และแนะนำงานของ Penguin X ในหน้านี้ได้', page: '/events/' },
  { id: 'halal', rank: 1, lang: 'en', markets: ['malaysia'], section: 'analysis', topic: 'market-entry', slug: 'halal-certification-restaurant-thailand',
    question: 'How does a restaurant get halal certification in Thailand?', th: 'ร้านอาหารในไทยขอรับรองฮาลาลอย่างไร',
    searches: [my('thailand halal logo', 390), my('halal certification thailand', 10), my('halal food thailand', 720)],
    note: 'เรื่องเฉพาะของผู้อ่านมาเลเซีย คำว่า halal food thailand ส่วนใหญ่เป็นนักท่องเที่ยว เขียนให้คนทำธุรกิจ' },
  { id: 'new-malls', rank: 1, lang: 'en', markets: EN, section: 'news', topic: 'Retail property', slug: 'new-malls-bangkok-2027-restaurant-space',
    question: 'Which new malls are opening in Bangkok, and do they have room for restaurants?', th: 'ห้างใหม่ในกรุงเทพฯ และพื้นที่ร้านอาหาร',
    searches: [sg('new mall bangkok', 90), my('new mall bangkok', 20)],
    note: 'เรามีข้อมูลโครงการอยู่แล้ว เป็นมุมที่เว็บท่องเที่ยวไม่มี', page: '/properties/' },
  { id: 'buy-restaurant', rank: 1, lang: 'en', markets: EN, section: 'analysis', topic: 'investment', slug: 'buy-restaurant-thailand-due-diligence',
    question: 'What should you check before buying a restaurant in Thailand?', th: 'ซื้อกิจการร้านอาหารในไทยต้องตรวจอะไรบ้าง',
    searches: [sg('restaurant for sale thailand', 10), my('restaurant for sale thailand', 10), sg('restaurant for sale bangkok', 10)],
    note: 'คนค้นน้อยแต่เป็นลูกค้า Business Matching โดยตรง' },
  { id: 'franchise', rank: 2, lang: 'en', markets: EN, section: 'analysis', topic: 'market-entry', slug: 'franchise-restaurant-thailand',
    question: 'How does restaurant franchising work in Thailand?', th: 'ระบบแฟรนไชส์ร้านอาหารในไทยทำงานอย่างไร',
    searches: [sg('thailand franchise', 10), my('thailand franchise', 10), sg('thailand food franchise', 10)],
    note: 'ใช้มุมมองจากสมาคมแฟรนไชส์และไลเซนส์ ซึ่งสื่ออื่นไม่มี', page: '/analysis/who-runs-thailand-restaurant-chains/' },
  { id: 'company-setup', rank: 2, lang: 'en', markets: EN, section: 'analysis', topic: 'market-entry', slug: 'set-up-company-thailand-restaurant',
    question: 'Which company structure suits a restaurant in Thailand?', th: 'ตั้งบริษัทแบบไหนเหมาะกับธุรกิจร้านอาหาร',
    searches: [sg('set up company in thailand', 10), my('set up company in thailand', 10)],
    note: 'สำนักงานกฎหมายแข่งลงโฆษณาคำนี้ราคาสูง แข่งด้วยมุมร้านอาหารโดยเฉพาะ' },
  { id: 'work-permit', rank: 2, lang: 'en', markets: EN, section: 'analysis', topic: 'market-entry', slug: 'work-permit-restaurant-owner-chef-thailand',
    question: 'Do foreign owners and chefs need a work permit in Thailand?', th: 'เจ้าของร้านและเชฟต่างชาติต้องมีใบอนุญาตทำงานไหม',
    searches: [sg('thailand work permit', 140), my('thailand work permit', 90)],
    note: 'ตอบเฉพาะเจ้าของร้านและเชฟ ไม่ต้องเขียนเรื่องวีซ่าทั่วไป ให้ทนายตรวจก่อนลง' },
  { id: 'tax', rank: 2, lang: 'en', markets: EN, section: 'analysis', topic: 'unit-economics', slug: 'taxes-restaurant-thailand',
    question: 'What taxes does a restaurant pay in Thailand?', th: 'ร้านอาหารในไทยเสียภาษีอะไรบ้าง',
    searches: [sg('thailand corporate tax rate', 110), my('thailand corporate tax rate', 40)],
    note: 'ใช้ข้อมูลกรมสรรพากร ใส่วันที่ของอัตราภาษี' },
  { id: 'cpn-landlord', rank: 2, lang: 'en', markets: EN, section: 'analysis', topic: 'operators', slug: 'central-pattana-mall-tenant-guide',
    question: 'What should a restaurant know before renting from Central Pattana?', th: 'เช่าพื้นที่กับ Central Pattana ต้องรู้อะไร',
    searches: [sg('central pattana', 390), my('central pattana', 390)],
    note: 'คนค้นส่วนหนึ่งเป็นนักลงทุนหุ้น เขียนจากมุมผู้เช่า', page: '/locations/' },
  { id: 'one-bangkok', rank: 3, lang: 'en', markets: EN, section: 'analysis', topic: 'neighborhood-alpha', slug: 'one-bangkok-restaurant-tenants',
    question: 'Is One Bangkok a good place to open a restaurant?', th: 'One Bangkok เหมาะเปิดร้านอาหารไหม',
    searches: [sg('one bangkok', 3600), my('one bangkok', 1900)],
    note: 'ตัวเลขสูงเพราะนักท่องเที่ยว อย่าใช้วัดความสำเร็จ แต่ช่วยให้คนรู้จักหน้าโครงการที่มีอยู่', page: '/properties/one-bangkok/' },

  // ---- Japanese ----
  { id: 'ja-regulation', rank: 1, lang: 'ja', markets: ['japan'], section: 'analysis', topic: 'market-entry', slug: 'ja-foreign-ownership-restaurant',
    question: 'タイの外資規制のもとで、日本企業は飲食店をどう運営できるのか', th: 'กฎหมายต่างชาติของไทย บริษัทญี่ปุ่นทำร้านอาหารได้อย่างไร',
    searches: [jp('タイ 外資規制', 50), jp('外国人事業法 タイ', 30)],
    note: 'เริ่มจากเรื่องนี้ ให้ทนายตรวจเนื้อหาและเจ้าของภาษาตรวจคำ' },
  { id: 'ja-open', rank: 1, lang: 'ja', markets: ['japan'], section: 'analysis', topic: 'market-entry', slug: 'ja-open-restaurant-thailand',
    question: 'タイで飲食店を開業するには何が必要か', th: 'เปิดร้านอาหารในไทยต้องมีอะไรบ้าง',
    searches: [jp('タイ 飲食店 開業', 40), jp('タイ 起業', 50), jp('タイ 進出', 30), jp('飲食店 海外進出', 50)],
    note: 'หน้าหลักภาษาญี่ปุ่น ลิงก์ไปทุกเรื่องที่เหลือ' },
  { id: 'ja-wage', rank: 1, lang: 'ja', markets: ['japan'], section: 'analysis', topic: 'unit-economics', slug: 'ja-minimum-wage-restaurant-staff',
    question: 'タイの最低賃金と飲食店の人件費はいくらか', th: 'ค่าแรงขั้นต่ำและต้นทุนพนักงานร้านอาหารในไทย',
    searches: [jp('タイ 最低賃金', 260)],
    note: 'คำที่คนญี่ปุ่นค้นมากที่สุดในกลุ่มธุรกิจ อัปเดตทุกครั้งที่ค่าแรงเปลี่ยน' },
  { id: 'ja-japanese-food', rank: 1, lang: 'ja', markets: ['japan'], section: 'analysis', topic: 'markets', slug: 'ja-japanese-restaurant-market-thailand',
    question: 'タイの日本食レストラン市場はまだ伸びるのか', th: 'ตลาดร้านอาหารญี่ปุ่นในไทยยังโตได้ไหม',
    searches: [jp('タイ 日本食レストラン', 50), jp('タイ 外食', 20)],
    note: 'ใช้ผลสำรวจร้านอาหารญี่ปุ่นของ JETRO กรุงเทพฯ เป็นแหล่งหลัก' },
  { id: 'ja-location', rank: 2, lang: 'ja', markets: ['japan'], section: 'analysis', topic: 'neighborhood-alpha', slug: 'ja-where-to-open-bangkok',
    question: 'バンコクのどのエリアに出店すべきか', th: 'ควรเปิดร้านย่านไหนในกรุงเทพฯ',
    searches: [jp('バンコク 飲食店', 30), jp('タイ 出店', 30), jp('バンコク 居抜き', 10)],
    note: 'มีข้อมูลย่านอยู่แล้ว เขียนใหม่จากมุมร้านญี่ปุ่น ไม่ใช่แปล', page: '/analysis/which-bangkok-zone-fits-your-restaurant/' },
  { id: 'ja-ma', rank: 2, lang: 'ja', markets: ['japan'], section: 'analysis', topic: 'investment', slug: 'ja-restaurant-ma-thailand',
    question: 'タイの外食企業を買収・提携するとき何を確認すべきか', th: 'ซื้อหรือร่วมทุนกับธุรกิจร้านอาหารไทยต้องตรวจอะไร',
    searches: [jp('タイ m&a', 20), jp('タイ 投資', 50)],
    note: 'ต่อยอดจากข่าว M&A ที่มีอยู่' },

  // ---- Korean ----
  { id: 'ko-open', rank: 1, lang: 'ko', markets: ['south-korea'], section: 'analysis', topic: 'market-entry', slug: 'ko-open-restaurant-thailand',
    question: '태국에서 식당을 창업하려면 무엇이 필요할까?', th: 'เปิดร้านอาหารในไทยต้องมีอะไรบ้าง',
    searches: [kr('태국 창업', 20), kr('태국 식당 창업', 10), kr('태국 사업', 30), kr('해외 창업', 40)],
    note: 'ตัวเลขนี้เป็น Google เท่านั้น คนเกาหลีใช้ Naver มากด้วย ให้เช็กคำค้นใน Naver ก่อนเขียน' },
  { id: 'ko-company', rank: 1, lang: 'ko', markets: ['south-korea'], section: 'analysis', topic: 'market-entry', slug: 'ko-company-foreign-ownership-thailand',
    question: '태국 법인 설립 시 외국인은 지분을 얼마나 가질 수 있을까?', th: 'ตั้งบริษัทในไทย คนต่างชาติถือหุ้นได้เท่าไร',
    searches: [kr('태국 법인설립', 40), kr('태국 회사 설립', 10)],
    note: 'ให้ทนายตรวจเนื้อหาและเจ้าของภาษาตรวจคำ' },
  { id: 'ko-thaifex', rank: 1, lang: 'ko', markets: ['south-korea'], section: 'news', topic: 'Events', slug: 'ko-thaifex-2027-guide',
    question: '타이펙스 2027, 식품·외식 기업이 가 볼 만할까?', th: 'THAIFEX 2027 คุ้มไหมสำหรับบริษัทอาหารเกาหลี',
    searches: [kr('thaifex', 140), kr('타이펙스', 90), kr('태국 식품 박람회', 20)],
    note: 'คำธุรกิจที่คนเกาหลีค้นมากที่สุด ควรขึ้นเว็บก่อน มี.ค. 2027', page: '/events/' },
  { id: 'ko-korean-food', rank: 2, lang: 'ko', markets: ['south-korea'], section: 'analysis', topic: 'markets', slug: 'ko-korean-restaurant-market-bangkok',
    question: '방콕 한식당 시장, 지금 들어가도 될까?', th: 'ตลาดร้านอาหารเกาหลีในกรุงเทพฯ ยังเข้าได้ไหม',
    searches: [kr('방콕 한식당', 140), kr('태국 한식당', 30)],
    note: 'คนค้นส่วนใหญ่เป็นนักท่องเที่ยวหาร้านกิน เขียนให้เจ้าของร้าน' },
  { id: 'ko-wage', rank: 2, lang: 'ko', markets: ['south-korea'], section: 'analysis', topic: 'unit-economics', slug: 'ko-minimum-wage-restaurant-staff',
    question: '태국 최저임금과 식당 인건비는 얼마일까?', th: 'ค่าแรงขั้นต่ำและต้นทุนพนักงานร้านอาหารในไทย',
    searches: [kr('태국 최저임금', 50), kr('태국 인건비', 10)],
    note: 'ใช้ข้อมูลชุดเดียวกับภาษาอังกฤษและญี่ปุ่น' },
];
