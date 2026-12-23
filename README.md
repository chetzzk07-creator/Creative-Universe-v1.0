> Start with [MUSE-REVIEW.md](MUSE-REVIEW.md) for the current build and media workflow. The notes below describe the earlier version.

# CHETZ CREATIVE UNIVERSE

An immersive, cinematic, interactive creative portfolio by
**Chetana Kamble (Chetz)** — multidisciplinary creative professional.

> **CREATE. EXPLORE. EXPERIMENT. EVOLVE.**
> Designing attention, not just graphics.

The design authority is Chetz's reference board: a dark cosmic universe with
six planetary destinations — Creator Planet, Design Galaxy, Photography
World, Motion Moon, Future Lab and Connection Portal — plus Home and the
Journal. Visual fidelity first, animation fidelity second, functionality
third. No portrait or generated face is ever shown; Chetz is represented by
typography, planets and her work.

## Current state

Homepage approved by Chetz and all sections built: Creator Planet (about,
roles, services, tools), Design Galaxy (13 selected works, masonry +
lightbox), Photography World (72 photographs, masonry + lightbox), Motion
Moon (16 videos, posters, click-to-play), Future Lab (real GitHub repos),
Journal (three complete articles), Connection Portal (real links, no
form). GSAP/Lenis motion, custom cursor, light/dark themes persisted,
mobile-responsive, reduced-motion, WebGL fallback, keyboard accessible.
Media titles are neutral numbered labels until Chetz titles them in admin
review — nothing is invented.

## Media derivatives (important)

Gallery media lives in Google Drive (`CHETZ — MEDIA MASTER`, source of
truth). Optimised derivatives (WebP, MP4 + posters) are generated into
`public/media/`, which is **gitignored**: this repo is pushed through a
UTF-8-only connector, so ~100 binary derivatives cannot be committed here.
`src/data/media-manifest.json` is committed and maps every item to its
derivative paths and Drive file ID.

- Local preview: run the pipeline in `docs/media-pipeline.md`
  (`scripts/sync-media.mjs`) so `public/media/` exists, then `npm run dev`.
- Production hosting needs Phase 6: derivatives in Supabase Storage / CDN
  — see `docs/phase-6-setup.md` and `docs/drive-sync-architecture.md`.
  A fresh clone without that step renders galleries without images; that
  is a hosting step, not a code bug, and it is not faked.

Planet textures are embedded as base64 modules in `src/assets/textures/*.ts`
so the hero is self-contained from a fresh clone.

## Stack

React + TypeScript + Vite · Tailwind CSS · Three.js + React Three Fiber +
Drei · GSAP + ScrollTrigger · Lenis · (Phase 6) Supabase + Vercel.
Supabase schema: `supabase/schema.sql`.

## Develop

```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm run build     # production build into dist/
npm run preview   # http://127.0.0.1:4173
```

Environment variables (Phase 6) are listed in `.env.example` — names only,
never commit real values.

## Content rules

- Real media only (Google Drive `CHETZ — MEDIA MASTER`, approval before
  publish). Never invent project titles, clients, statistics or achievements.
- Public contacts: chetzzk07@gmail.com · instagram.com/chetzcreates ·
  instagram.com/shot.bystill · instagram.com/awakened._aura ·
  linkedin.com/in/chetana-kamble/ · github.com/chetzzk07-creator
