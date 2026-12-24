// Small pieces of wording on the article page, shared with the back office preview.
import { howToTopicBySlug } from '../data/howto';

/** Thai label for sub-topic tags (cost → ต้นทุน); other tags shown as-is. */
export const tagLabel = (t: string) => howToTopicBySlug(t)?.th ?? t;
export const fmt = (date: Date) =>
  date.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
/** Long headlines get a smaller size. Thai vowels and tone marks above or below a letter are not counted. */
export const isLongTitle = (title: string) => title.replace(/\p{Mn}/gu, '').length > 80;
