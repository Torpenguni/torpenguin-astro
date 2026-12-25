// Banners at the very top of every page, above the logo. With two or more live items they
// take turns, 10 seconds each; with one it simply stays.
// `supersupp` is drawn in code (components/SuperSuppBanner.astro). Any other banner is a picture:
//   { image: '/banners/x.webp', imageMobile: '/banners/x-m.webp', alt: '...', url: 'https://...', background: '#000', showUntil: '2027-01-31' }
// Picture sizes: 2880x400 for computers (keep words inside the middle 1500px, narrower screens crop the sides) and 1170x396 for phones.
// An item with a `showUntil` date is dropped by the first build after that day, and hidden in the browser until then.
export const TOP_BANNER_SECONDS = 10;

export type TopBanner =
  | { kind: 'supersupp'; showUntil?: string }
  | { kind?: undefined; image: string; imageMobile?: string; alt: string; url: string; background?: string; showUntil?: string };

export const topBanners: TopBanner[] = [{ kind: 'supersupp' }];
