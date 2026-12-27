// What a brand tells the back office about itself. The rest of src/cms is the same for every brand.
import type { Editor } from '@tiptap/core';
import type { SitePost } from '../api';
import type { Ctx, View } from '../article';

type Data = Record<string, any>;
export type BrandId = 'torpenguin' | 'spoonasia';

export interface Brand {
  id: BrandId;
  name: string;
  logo: () => Node;
  /** In sentences such as "everyone will see this on …". */
  place: string;
  /** Address of its site when that is not the one this back office runs on; '' when it is. */
  origin: string;
  /** Links to these addresses stay in the same window. */
  own: RegExp;
  media: string;  // storage bucket its pictures wait in
  backup: string; // name under which unsaved text is kept in this browser
  social: boolean; // has layouts for social posts
  /** A picture or page of its site, as an address that works from here. */
  pic: (src: string) => string;
  page: (url: string) => string;
  /** The filter above the list of articles. */
  cats: [string, string][];
  /** One line of the list, from the site's list or from a draft. */
  item: (from: { post?: SitePost; data?: Data }) => { title: string; cat: string; about: string; date: string; image?: string };
  /** Its own screens, between "บทความ" and "รายชื่อ". */
  extra: { path: string; label: string; open: (ctx: Ctx) => Promise<View | HTMLElement> }[];
  article: () => Promise<Article>;
  people: { key: string; title: string; file: string; empty: string; cols: [string, string, ((v: string | null) => string)?][] }[];
  /** In "วิธีใช้": its steps for filling in the details, and sections of its own. */
  help: { details: string; more: [string, string[]][] };
  /** What an admin should do when articles cannot go live at once. */
  publishHelp: { text: string; links: [string, string][] };
}

export interface Draft { data: Data; body: string; slug: string; liveUrl?: string }
/** Something an article needs before it goes out. `say` replaces "ยังขาด: label" in the message. */
export interface Need { label: string; done: () => boolean; at: () => HTMLElement | null; advised?: string; say?: () => string }

/** How one brand's articles are written. Loaded when the first article is opened. */
export interface Article {
  keys: { date: string; updated: string; lead: string };
  slugFrom: string; // the detail an automatic address starts with when the title has no English words
  notProse: string[]; // details that are not running text
  linkExample: string;
  blank: (wish?: string) => { data: Data; slug?: string };
  form: (f: Form) => Kind;
  /** The name of the first detail that is not valid, or nothing. */
  wrong: (data: Data) => string | undefined;
  preview: (d: Draft, next?: string) => Promise<boolean>;
}
type Part = Node | string | null | undefined | false;
interface TextOptions { rows?: number; help?: string; count?: [number, number] | (() => [number, number]); type?: string; placeholder?: string }
/** What the writing screen lends to a brand to build its details with. */
export interface Form {
  ctx: Ctx; data: Data; site?: SitePost; wasLive: boolean; side: HTMLElement; title: HTMLTextAreaElement;
  editor: () => Editor | null; code: () => HTMLTextAreaElement | null; body: () => string; slug: () => string; live: () => boolean;
  set: (key: string, v: any) => void; touch: () => void; checks: () => void; show: (el: HTMLElement | null) => void;
  text: (key: string, label: string, o?: TextOptions) => HTMLElement;
  lines: (key: string, label: string, help: string) => HTMLElement;
  check: (key: string, label: string, help?: string) => HTMLElement;
  choose: (key: string, label: string, options: [string, string][], onchange?: () => void) => HTMLElement;
  pairs: (key: string, a: [string, string], b: [string, string], add: string) => HTMLElement;
  group: (title: string, open: boolean, ...kids: any[]) => HTMLElement;
  pull: () => HTMLElement; cover: (help: string) => HTMLElement; date: () => HTMLElement; address: (help: string) => HTMLElement; freshen: (label: string) => HTMLElement | false;
}
export interface Kind {
  needs: Need[];
  top?: Part; parts: Part[];
  /** Said once more before publishing, without stopping it. */
  missing: () => (string | false | null | undefined)[];
  changed: () => void; look: () => void; stop: () => void;
}
