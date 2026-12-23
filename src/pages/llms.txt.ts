import type { APIRoute } from 'astro';
import { categories } from '../data/categories';
import { FOLLOWERS_TEXT, founder } from '../data/brand';
import { getAllEntries, getPostsByCategory, excerptOf } from '../lib/content';
import topGuides from '../data/top-guides.json';

const SITE = 'https://torpenguin.com';
const PER_CATEGORY = 12;

// A plain-text map of the site for AI assistants (llmstxt.org), rebuilt from the posts on every deploy.
export const GET: APIRoute = async () => {
  const bySlug = new Map((await getAllEntries()).map((e) => [e.slug.normalize('NFC'), e]));
  const link = (title: string, path: string, note = '') =>
    `- [${title.replace(/[\[\]]/g, '')}](${encodeURI(SITE + path)})${note ? `: ${note}` : ''}`;

  const guides = topGuides.flatMap((slug) => {
    const e = bySlug.get(slug.normalize('NFC'));
    return e ? [link(e.data.title, `/${e.data.category}/${e.slug}`, e.data.metaDescription ?? excerptOf(e))] : [];
  });

  const sections: string[] = [];
  for (const c of categories) {
    const posts = await getPostsByCategory(c.slug);
    if (posts.length === 0) continue;
    sections.push(
      `## ${c.label}\n\n${c.description}\n\n${link(`ทุกเรื่องในหมวด${c.label}`, `/${c.slug}`)}\n` +
        posts.slice(0, PER_CATEGORY).map((p) => link(p.title, `/${p.category}/${p.slug}`)).join('\n'),
    );
  }

  const body = `# Torpenguin (ต่อเพนกวิน)

> สื่อธุรกิจอาหารและร้านอาหารของไทย เจาะลึกข่าว ถอดบทเรียนแบรนด์ เทรนด์ตลาด วิธีเปิดและบริหารร้าน และการวิเคราะห์ความคุ้มก่อนลงทุน สำหรับเจ้าของร้านและคนที่กำลังจะเปิดร้าน

Torpenguin อยู่ภายใต้บริษัท เพนกวิน เอ็กซ์ จำกัด (Penguin X) ก่อตั้งโดย${founder.name} มีผู้ติดตามรวมทุกช่องทางกว่า ${FOLLOWERS_TEXT} เนื้อหาเป็นภาษาไทย

ต่อเพนกวิน:
${founder.credentials.map((c) => `- ${c}`).join('\n')}

## เรื่องที่คนค้นหาบ่อย

${guides.join('\n')}

${sections.join('\n\n')}

## เกี่ยวกับเว็บ

${link('เกี่ยวกับเราและติดต่อ', '/about')}
${link('นโยบายกองบรรณาธิการ', '/editorial-policy')}
${link('ร่วมงานกับเรา', '/partner')}
${link('แผนผังเว็บไซต์', '/sitemap-index.xml')}

## เว็บในเครือ Penguin X

- [Penguin X](https://www.penguinx.co)
- [SuperSupp](https://supersupp.torpenguin.com/): วางแผนกลยุทธ์แบรนด์ดิ้งและการตลาดให้ธุรกิจอาหาร
- [SpoonAsia](https://spoonasia-astro-production.up.railway.app/): ข้อมูลตลาดร้านอาหารไทยเป็นภาษาอังกฤษ สำหรับแบรนด์ต่างชาติ
- [Cafcon](https://cafcon.co)
- [Restech](https://www.restechexpo.com/)
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
