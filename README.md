# ascii-pond

A personal interactive website built with **Next.js 16 + React 19 + TypeScript**, featuring an interactive Canvas 2D ASCII koi pond, bilingual Chinese/English navigation, light/dark themes, a video demo player with chapter markers, and an About page with a 3D rotating project ring.

> Visual design and pond interaction inspired by [daoho.dev](https://www.daoho.dev/). This repository is an independent Next.js/TypeScript implementation.

## Quick Start

Requires Node.js 22+ and npm:

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:8082/`.

Production build:

```bash
npm run typecheck
npm run build
npm start
```

## Personalization (Private Local Overlay)

Personal information, emails, filing numbers, custom avatars, demo videos, and private media are intentionally excluded from Git via `.gitignore`:

1. Copy [`site-config.example.json`](./site-config.example.json) to `.local/site-config.json` and fill in your own details.
2. Put any private images/posters/logos in `public/private/` and reference them as `/private/...` in `.local/site-config.json`.
3. Without `.local/site-config.json`, the app runs cleanly with open-source placeholder defaults.

To test the clean public build locally even when `.local/site-config.json` exists:

```powershell
$env:PUBLIC_BUILD="1"; npm run build
```

## Project Structure

```text
src/app/                 Next.js App Router pages, layout, and CSS
src/components/          Navigation, theme, koi pond, demo player, and About components
src/content/             Site copy, tech stack, and default placeholder data
src/lib/                 Canvas koi pond engine, metadata helpers, and config loader
public/                  Shared fonts, UI icons, and public assets
public/private/          Gitignored personal media overlay
.local/                  Gitignored personal config and local deploy settings
site-config.example.json Example schema for .local/site-config.json
```

`src/app/reference.css` and `src/app/site.css` are plain CSS (no Tailwind generator).
