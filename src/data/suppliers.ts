// Companies behind the sponsored supplier stories, keyed by the article's `sponsorName`.
// Shown once, at the end of the article (components/SupplierCredit.astro). Logos stay off the cards on purpose:
// in the listing they made the section look like an ad shelf.
// `dark`: the official logo is made for dark backgrounds.
export interface Supplier { logo: string; width: number; height: number; does: string; url: string; link?: string; dark?: boolean }

export const suppliers: Record<string, Supplier> = {
  'Food System X': { logo: '/partner/suppliers/food-system-x.webp', width: 560, height: 121, does: 'ออกแบบครัวร้านอาหารและครัวกลาง', url: 'https://foodsystemx.com/', dark: true },
  Boncafe: { logo: '/partner/suppliers/boncafe.webp', width: 480, height: 109, does: 'ผลิตกาแฟ และขายเครื่องชงให้ธุรกิจ', url: 'https://www.boncafe.co.th/' },
  'ช.ฟาร์มกุ้ง': { logo: '/partner/suppliers/chor-farmkung.webp', width: 205, height: 206, does: 'ขายส่งกุ้งให้ร้านอาหาร จังหวัดราชบุรี', url: 'https://www.openlink.co/chorfarmkung', link: 'ช่องทางติดต่อ' },
  'Patana Intercool': { logo: '/partner/suppliers/patana-intercool.webp', width: 113, height: 114, does: 'ผลิตและขายตู้แช่สำหรับธุรกิจ', url: 'https://www.patanaintercool.com/' },
};
