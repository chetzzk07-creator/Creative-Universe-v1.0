# CHETZ CREATIVE UNIVERSE

An immersive, cinematic, interactive creative portfolio by
**Chetana Kamble (Chetz)** — multidisciplinary creative professional.

> **CREATE. EXPLORE. CONNECT. EVOLVE.**
> Designing attention, not just graphics.

The design authority is Chetz's reference board: a dark cosmic universe with
six planetary destinations — Creator Planet, Design Galaxy, Photography
World, Motion Moon, Future Lab and Connection Portal — plus Home and the
Journal. Visual fidelity first, animation fidelity second, functionality
third. No portrait or generated face is ever shown; Chetz is represented by
typography, planets and her work.

## Current state

**First production homepage preview** (awaiting Chetz's visual approval before
remaining sections and backend are built):

- Cinematic loader (orbital ring, progress, skip, hard timeout)
- Full-screen 3D hero recreating the reference composition: procedural
  planets with fresnel atmospheres, ringed giant cropped bottom-right,
  multi-layer parallax starfield, nebula sprites, orbital lines, labelled
  planet navigation with hover/selected camera transitions
- GSAP letter-by-letter hero entrance, Lenis smooth scrolling,
  ScrollTrigger editorial reveals
- Destinations index, Journal titles, footer with real links only
- Light (warm editorial dawn) / dark (cosmic) themes, persisted
- Custom cursor with magnetic CTA (fine pointers only)
- Mobile-responsive, `prefers-reduced-motion` support, WebGL fallback

Not yet built (by design, pending preview approval): the six destination
sections with real Drive media, three full Journal articles, Google Drive
sync + Supabase admin dashboard — see
[`docs/drive-sync-architecture.md`](docs/drive-sync-architecture.md).

## Stack

React + TypeScript + Vite · Tailwind CSS · Three.js + React Three Fiber +
Drei · GSAP + ScrollTrigger · Lenis · (Phase 6) Supabase + Vercel.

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
