# CHETZ CREATIVE UNIVERSE — updated source (23 Dec 2026)

Complete source for the portfolio website. Content, images and space theme preserved.
No face/portrait, no invented stats, clients or results.

## What changed in this update
1. First screen shows name + role: "Chetana Kamble — Chetz" and
   "Multidisciplinary creator · Graphic designer · Social media creative ·
   Brand creative · Visual storyteller" (hero and intro gate).
2. Intro: short, SKIP INTRO always visible, Escape skips, reduced-motion
   skips instantly, and returning visitors (localStorage `chetz-intro-seen`)
   no longer replay the cinematic at all. Replay manually with `?intro=full`.
3. Clear primary "VIEW WORK" button on the first screen jumps straight to
   Featured Work. BEGIN JOURNEY and HIRE / CONTACT remain as secondary paths.
4. Featured Work section first below the hero: Design Galaxy (13 designs),
   Photography World (72 frames), Motion Moon (16 motion pieces), each as
   Brief / Role / Work / Result using only provided facts; results state
   honest live/ongoing status, never invented client outcomes.
5. Mobile/readability/reduced-motion: single-column featured cards, larger
   readable fact text, 48px+ targets, no horizontal overflow (360/390px
   checked), lazy-loaded featured images, global reduced-motion CSS that
   disables animation/transition and forces reveals visible.

## Run locally
```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # type-check + production build into dist/
npm run preview    # http://127.0.0.1:4173
```
Note: `/media/...` files are served in production by the Vercel rewrite in
`vercel.json` to the public Blob store, so gallery media loads on the live
site; a plain local preview without that rewrite will show empty media slots.

## Deploy (only with Chetz's approval)
- GitHub repo: Creative-Universe-v1.0 — push source there.
- Vercel project: creative-universe-v1-0 (https://creative-universe-v1-0.vercel.app)
  Build command `npm run build`, output `dist` (already in vercel.json).
- Do not overwrite the separate older `chetz-creative-universe.vercel.app` project.
- Git auto-deploy needs Vercel's GitHub app granted access to the repo;
  otherwise redeploy from the Vercel dashboard / connector after pushing.

## Missing facts (needed for stronger case studies, never invented)
- Per-project client/brand names she approves naming (41 flagged items pending).
- Real outcomes per project (reach, saves, enquiries, sales) if she wants
  Result lines beyond honest live/ongoing status.
- Dates, tools per piece, and which single pieces are her personal best.
