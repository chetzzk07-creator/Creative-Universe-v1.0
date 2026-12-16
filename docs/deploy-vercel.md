# Deploying CHETZ CREATIVE UNIVERSE on Vercel

## Important: existing project is a different site
The Vercel team already has a project named `chetz-creative-universe`
(domain chetz-creative-universe.vercel.app) linked to a different GitHub repo
(`chetzzk07-creator/chetz-creative-universe`, Lovable/TanStack). Do NOT
overwrite it. This build deploys as a new project, suggested name
`creative-universe-v1-0`, linked to `chetzzk07-creator/Creative-Universe-v1.0`.

## Why media needs Blob storage
Optimised derivatives live in `public/media/` (202 files, ~134 MB) and are
gitignored because the GitHub connector cannot push binary files. A plain
Git-linked Vercel deploy would therefore have broken galleries. Media is
hosted in a public Vercel Blob store instead; the site keeps using
`/media/...` paths via a rewrite.

## Steps (each Vercel/GitHub write needs Chetz's approval card)
1. Create public Blob store `chetz-universe-media` (region bom1) in team
   chetzzk07-5112. Note the store id + BLOB_READ_WRITE_TOKEN.
2. `BLOB_READ_WRITE_TOKEN=... bash scripts/upload-media-to-blob.sh`
   (uploads all 202 derivatives, paths preserved).
3. In `vercel.json`, add before the SPA rewrite:
   `{ "source": "/media/:path*", "destination": "https://<store-id>.public.blob.vercel-storage.com/media/:path*" }`
   Commit + push to Creative-Universe-v1.0 main.
4. Create Vercel project `creative-universe-v1-0` linked to the GitHub repo
   (framework Vite, build `npm run build`, output `dist`), production branch main.
5. Verify deployment READY; check `/`, a section route, one design image,
   one photography image, one motion poster + video return HTTP 200.

## Notes
- Per-file `upload_file` deployment uploads are not viable: every connector
  write needs an approval card and large videos exceed CLI argument limits.
- Phase 6 (Supabase + Drive sync admin) remains pending Chetz's accounts;
  Blob-hosted derivatives are the interim production media host, regenerated
  by scripts/sync-media.mjs + the upload script above.

## Deployed 2026-12-16
- Blob store: `chetz-universe-media-prod` (bom1, public), base
  https://ykergeoshvnkeacf.public.blob.vercel-storage.com — all 202 media
  derivatives uploaded under `media/…`. (An earlier empty store
  `chetz-universe-media` also exists; it holds nothing.)
- `vercel.json` rewrites `/media/:path*` to that Blob base.
- Vercel project: `creative-universe-v1-0` (team chetzzk07-5112).
- Git auto-deploy pending: Vercel's GitHub app does not yet have access to
  `chetzzk07-creator/Creative-Universe-v1.0`. Grant it in GitHub Settings →
  Applications → Vercel → repository access, then link the project to the
  repo in Vercel project Settings → Git. Until then, deployments are pushed
  directly via the Vercel connector.
