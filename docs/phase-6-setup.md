# Phase 6 — Live Drive Sync + Admin: what Chetz needs to create

The website code, media manifest and sync architecture are ready. Live
automatic sync needs three accounts only Chetz can create/approve. Nothing
here is faked in the UI — there is no dummy admin until these exist.

## 1. Supabase project (database, admin auth, media storage)
1. Create a project at supabase.com (free tier is fine to start).
2. SQL editor → paste and run `supabase/schema.sql`.
3. Storage → create a public bucket named `media` (derivatives only;
   originals stay in Drive).
4. Authentication → create your admin user (email + password), then insert
   your user id/email into `public.admin_users`.
5. Copy the Project URL, anon key and service-role key.
   Service-role key is a secret: server-side only, never in the repo.

## 2. Vercel project (hosting + serverless sync worker + cron)
1. Import `chetzzk07-creator/Creative-Universe-v1.0` at vercel.com.
2. Framework preset: Vite. Build `npm run build`, output `dist`.
3. Environment variables (see `.env.example`): Supabase URL/keys,
   Google OAuth client id/secret + refresh token (below).
4. Cron: a `vercel.json` cron entry will call `/api/sync` every 5 minutes
   once the worker is deployed (added with the worker code in Phase 6).

## 3. Google Cloud OAuth (Drive access for the sync worker)
1. console.cloud.google.com → new project → enable Google Drive API.
2. OAuth consent screen (External, your email as test user to start).
3. Credentials → OAuth client ID (Web application), redirect URI =
   the Vercel callback URL provided with the worker.
4. Authorise once with the Google account that owns
   `CHETZ — MEDIA MASTER`, scope `drive.readonly`. The worker stores the
   refresh token as a Vercel secret and only ever reads the approved
   MEDIA MASTER folders.

## What then gets built (Phase 6 code)
- `/api/sync` worker: scheduled reconciliation (~5 min) + manual Sync Now,
  idempotent upserts by Drive file ID, optimisation to WebP/MP4 + posters,
  upload to Supabase Storage, new files land as `pending`.
- Private `/admin` (Supabase Auth): preview, approve/reject, publish/
  unpublish, edit title/description/category, archive/restore, reassign
  section, sync history + errors, Sync Now.
- Public galleries read `published` rows only; a failed sync never empties
  a gallery; Drive deletions soft-archive and unpublish.

## Until then
Galleries render from the committed `src/data/media-manifest.json` and
derivatives generated locally by `scripts/sync-media.mjs` into
`public/media/` (gitignored — see `docs/media-pipeline.md`). A fresh clone
needs that script (or the Phase 6 storage step) before media appears.
