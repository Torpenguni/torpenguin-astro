// "What next" box at the end of an article, matched to the article's category:
// practical categories point to the books, story categories to the YouTube channel.
import { BOOK_SHOP_URL, YOUTUBE_URL } from './brand';

const ctas: Record<string, { title: string; body?: string; label: string; href: string }> = {
  'start-business': {
    title: 'อยากคิดตัวเลขร้านให้ครบตั้งแต่ในกระดาษ',
    body: 'หนังสือ “เจ๊งในกระดาษ” พาคิดต้นทุน ยอดขาย และจุดคุ้มทุนก่อนเปิดร้าน',
    label: 'ดูหนังสือ',
    href: BOOK_SHOP_URL,
  },
  operations: {
    title: 'หนังสือธุรกิจร้านอาหารของต่อเพนกวิน',
    body: '7 เล่ม รวมวิธีคิดเรื่องต้นทุน ระบบร้าน และการขาย',
    label: 'ดูหนังสือทั้งหมด',
    href: BOOK_SHOP_URL,
  },
};
ctas['cost-profit'] = ctas.operations;
ctas.marketing = ctas.operations;

ctas['supplier-guides'] = {
  title: 'อยากให้เจ้าของร้านรู้จักสินค้าของคุณ',
  body: 'ทำคอนเทนต์ร่วมกับ Torpenguin แบบโปร่งใส มีป้ายกำกับชัด',
  label: 'ดูการร่วมงาน',
  href: '/partner',
};

const fallback = {
  title: 'เรื่องแบบนี้ เราเล่าเป็นคลิปยาวทุกสัปดาห์',
  label: 'ดูช่อง YouTube',
  href: YOUTUBE_URL,
};

export const getCta = (category: string) => ctas[category] ?? fallback;
