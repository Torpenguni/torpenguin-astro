# torpenguin.com

Astro-based personal site for **Torpenguin** — essays on building, operating, and scaling F&B in Asia.

Torpenguin built Penguin Eat Shabu (40+ outlets in Bangkok) and runs SpoonAsia. This is his personal site, separate from SpoonAsia.

## 🚀 Quick Start (Local Development)

### First-time setup

Open Terminal, `cd` into this folder, then run:

```bash
npm install
```

(This downloads all the components Astro needs. Takes ~1–2 minutes the first time.)

### Run the dev server

```bash
npm run dev
```

Open your browser to **http://localhost:4321** — that's your site running locally.

Any change you save to a file will **automatically refresh the browser**.

To stop the server: press **Ctrl + C** in the Terminal.

> Articles are written at **/admin** (see docs/cms.md).

## 📁 Folder Structure

```
torpenguin-astro/
├── public/                  ← Static files (logo, images, robots.txt)
│   └── logo.svg
├── src/
│   ├── pages/               ← Each file = one URL on your site
│   │   ├── index.astro      → /
│   │   ├── essays/
│   │   │   ├── index.astro  → /essays
│   │   │   └── [slug].astro → /essays/<essay-or-topic>
│   │   ├── topics.astro     → /topics
│   │   ├── about.astro      → /about
│   │   ├── contact.astro    → /contact
│   │   ├── privacy.astro · terms.astro · colophon.astro
│   │   └── 404.astro
│   ├── content/
│   │   ├── config.ts        ← Content collection schema (essays)
│   │   └── essays/          ← Essay markdown files
│   ├── data/
│   │   └── topics.ts        ← Topic definitions (slugs, labels, descriptions)
│   ├── layouts/
│   │   └── BaseLayout.astro ← Shared <head>, nav, footer
│   ├── components/
│   │   ├── Nav.astro
│   │   └── Footer.astro
│   └── styles/
│       └── global.css       ← All design tokens & component styles
├── astro.config.mjs
├── package.json
└── README.md (this file)
```

## ✏️ How to edit content

- **Essays** → add a `.md` file to `src/content/essays/` (or use `/admin`)
- **Topics** → `src/data/topics.ts` (keep in sync with the `topic` enum in `src/content/config.ts`)
- **Homepage text** → `src/pages/index.astro`
- **Nav links** → `src/components/Nav.astro`
- **Footer** → `src/components/Footer.astro`
- **Colors / fonts / spacing** → `src/styles/global.css` (top of file)

### Essay frontmatter

```yaml
---
title: "Your essay title"
dek: "One-sentence subhead."
topic: scaling          # building | operations | scaling | unit-economics | f-and-b
tag: "Scaling"          # short display label above the headline
author: Torpenguin
date: 2026-05-20
readTime: "8 min read"
draft: false            # set true to hide from the site
---
```

## 🧩 Back office

Login and editing at `/admin`: see [docs/cms.md](docs/cms.md).

## 🚢 Deploying to Railway

Railway deploys every push to `main`:

1. Build step: `npm run build` creates `dist/` (about 40 seconds, 2,600+ pages).
2. Start: `npm start` serves `dist/`. It only builds again if `dist/` is missing.
3. Healthcheck: Railway asks for `/` and switches visitors to the new version once it answers 200. Until then the old version stays up.

The healthcheck path is set in Railway: service → Settings → Deploy → Healthcheck Path = `/`. Without it, the site is down while a new version starts.

## 🎨 Design Tokens

All color, type, and spacing tokens live as CSS variables at the top of `src/styles/global.css`:

```css
:root {
  --paper: #FAF7F5;        /* warm cream background */
  --ink: #0A0A0A;          /* near-black foreground */
  --accent: #B85A2A;       /* terracotta accent */
  /* ... */
}
```

Change once → applies site-wide.

## 📚 Useful Commands

| Command            | What it does                                |
|--------------------|---------------------------------------------|
| `npm install`      | Install dependencies (first time only)      |
| `npm run dev`      | Run local dev server at localhost:4321      |
| `npm run build`    | Build production site into `dist/`          |
| `npm run preview`  | Preview the built production site           |

## ⚠️ Things to know

- Astro pages end in `.astro`, not `.html`. The syntax is HTML + a small `---` block at the top for JavaScript ("frontmatter").
- The site is static by default — fast & cheap to host.
- Fonts load from Google Fonts (Plus Jakarta Sans, Source Serif 4, JetBrains Mono).
