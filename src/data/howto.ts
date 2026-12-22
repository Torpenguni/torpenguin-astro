// Sub-topics shown as chips on the บริหารร้าน (operations) page, backed by
// tag-archive pages (/tag/<slug>) so each is an indexable, keyword-targeted hub.
// `slug` must match the English tag string used on posts.

export interface HowToTopic {
  slug: string;
  label: string; // English display (matches nav style)
  th: string; // Thai keyword for headings / SEO
}

export const howToTopics: HowToTopic[] = [
  { slug: 'cost', label: 'Cost', th: 'ต้นทุน' },
  { slug: 'marketing', label: 'Marketing', th: 'การตลาด' },
  { slug: 'team', label: 'Team', th: 'ทีมงาน' },
  { slug: 'systems', label: 'Systems', th: 'ระบบร้าน' },
  { slug: 'menu', label: 'Menu', th: 'เมนู' },
  { slug: 'recipes', label: 'Recipes', th: 'สูตรและเทคนิคครัว' },
];

/** Chips on the operations page; cost and marketing now have their own categories. */
export const operationsTopics = howToTopics.filter((t) => !['cost', 'marketing'].includes(t.slug));

export const howToTopicBySlug = (slug: string): HowToTopic | undefined =>
  howToTopics.find((t) => t.slug === slug);
