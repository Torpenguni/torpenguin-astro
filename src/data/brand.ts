import site from './site.json';

// Figures, mailboxes and social links live in site.json so the content team can edit them at /admin.
// One place for the facts and figures the site shows about Torpenguin and its
// founder. Update numbers here (with the month they were checked) so every
// page — About, Partner, author boxes, JSON-LD — stays consistent.

export const STATS_AS_OF = site.statsAsOf;

/** Total followers across all Torpenguin channels, written as Thai text. */
export const FOLLOWERS_TEXT = site.followersText;

export const stats = site.stats;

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
  sameAs: [site.youtubeUrl, site.facebookUrl, site.instagramUrl],
};

export const BOOK_SHOP_URL = site.bookShopUrl;
export const YOUTUBE_URL = site.youtubeUrl;
export const FACEBOOK_URL = site.facebookUrl;
export const INSTAGRAM_URL = site.instagramUrl;
export const LINE_URL = site.lineUrl;
// Mailboxes the team really reads.
export const CONTACT_EMAIL = site.contactEmail;
export const TOR_EMAIL = site.torEmail;
// English-language sister site for foreign brands. Change here when spoonasia.com goes live.
export const SPOONASIA_URL = 'https://spoonasia-astro-production.up.railway.app';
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
