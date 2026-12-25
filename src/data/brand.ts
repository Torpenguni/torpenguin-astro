// One place for the facts and figures the site shows about Torpenguin and its
// founder. Update numbers here (with the month they were checked) so every
// page — About, Partner, author boxes, JSON-LD — stays consistent.

export const STATS_AS_OF = 'ธันวาคม 2569';

/** Total followers across all Torpenguin channels, written as Thai text. */
export const FOLLOWERS_TEXT = '2 ล้านคน';

export const stats = [
  { value: '2 ล้าน+', label: 'ผู้ติดตาม Torpenguin ทุกช่อง' },
  { value: '12,000+', label: 'เจ้าของร้านอาหารทั่วประเทศที่อยู่ในคอมมูนิตี้' },
  { value: '5,000+', label: 'ผู้ประกอบการที่ผ่านหลักสูตร Restaurant Business Academy' },
  { value: '35,000+', label: 'คนที่มาเดินงานที่เราจัดในทุกปี' },
];

export const founder = {
  name: 'ต่อเพนกวิน (Torpenguin)',
  role: 'Founder & CEO of PenguinX and Creator of Torpenguin',
  credentials: [
    'ประสบการณ์กว่า 13 ปีในงานออกแบบ การตลาด แบรนด์ และการบริหารร้านอาหาร',
    'นายกสมาคมแฟรนไชส์และไลเซนส์ (ประเทศไทย)',
    'ผู้อำนวยการหลักสูตร Restaurant MBA มหาวิทยาลัยหอการค้าไทย',
    'ผู้เขียนหนังสือธุรกิจร้านอาหาร 7 เล่ม รวมถึง “เจ๊งในกระดาษ” (No.1 Best Seller, B2S Awards 2025 หนังสือการเงินที่สุดแห่งปี)',
    'วิทยากรมากกว่า 1,000 เวที',
  ],
  sameAs: [
    'https://www.youtube.com/@torpenguin',
    'https://www.facebook.com/torpenguin',
    'https://www.instagram.com/torpenguin.tor',
  ],
};

export const BOOK_SHOP_URL = 'https://shop.line.me/@torpenguin';
export const YOUTUBE_URL = 'https://www.youtube.com/@torpenguin';
export const FACEBOOK_URL = 'https://www.facebook.com/torpenguin';
export const INSTAGRAM_URL = 'https://www.instagram.com/torpenguin.tor';
export const LINE_URL = 'https://line.me/R/ti/p/@torpenguin';
// Mailboxes the team really reads.
export const CONTACT_EMAIL = 'torpenguin.channel@gmail.com';
export const TOR_EMAIL = 'tor@penguinx.co';
// English-language sister site for foreign brands. Change here when spoonasia.com goes live.
export const SPOONASIA_URL = 'https://spoonasia-astro-production.up.railway.app';
// Not finished yet (Dec 2026): its name shows without a link. Set to true to turn every link back on.
export const SPOONASIA_LIVE = false;
// Branding & marketing agency for food suppliers. Stays on this subdomain when torpenguin.com moves to this site.
export const SUPERSUPP_URL = 'https://supersupp.torpenguin.com/';
export const PARTNER_EMAIL = CONTACT_EMAIL;

// Newsletter signups are stored in the Supabase project "torpenguin"
// (table public.newsletter_subscribers). The publishable key can only INSERT
// into that table (row-level security); it cannot read the list.
// Export the list from the Supabase dashboard, or move it to a mail provider later.
export const NEWSLETTER = {
  endpoint: 'https://pqxbieixljqfqjhycmxw.supabase.co/rest/v1/newsletter_subscribers',
  publishableKey: 'sb_publishable_FNgnFtx4wM09JB7z6XGDHg_hTsosZPt',
};
export const HAS_NEWSLETTER = true;
