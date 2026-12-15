# Media pipeline

Google Drive (**CHETZ — MEDIA MASTER**) is the source of truth for all site
media: 13 selected works (`01 — SELECTED WORKS`), 72 photographs
(`02 — PHOTOGRAPHY`) and 16 motion pieces (`03 — MOTION LAB`). Originals in
Drive are never modified by this pipeline.

## Flow

```
Drive (source of truth)
  │  download (Drive connector CLI, alt=media)
  ▼
.media-originals/            ← gitignored, local only
  │  node scripts/sync-media.mjs   (ffmpeg)
  ▼
public/media/                ← gitignored derivatives
  design/{nn}-thumb.webp        max 640w,  WebP q78
  design/{nn}-large.webp        max 1400w, WebP q82
  photography/frame-{nnn}-thumb.webp / -large.webp   (same sizes)
  motion/{nn}-poster.webp       frame at ~1s (or 10% if short), max 854w
  motion/{nn}.mp4               max 720p (1280×720 landscape / 720×1280
                                portrait), H.264 CRF 26, AAC 96k when the
                                source has audio, +faststart
src/data/media-manifest.json ← committed; the site reads this
```

Aspect ratio is always preserved and nothing is upscaled beyond the
original. EXIF/metadata is stripped from derivatives. Items are ordered by
natural filename sort within each Drive folder and numbered sequentially.

Titles in the manifest are deliberately neutral — "Selected Work 01",
"Frame 001", "Motion 01". Real titles and categories come from Chetz's
admin review under the approval-before-publish flow (Phase 6); they are
never invented by the pipeline, and raw Drive filenames are never published.

## Why derivatives are gitignored

The GitHub connector push is UTF-8-only, so binary files (WebP/MP4) cannot
be committed through it. `public/media/` and `.media-originals/` are
therefore gitignored; only `src/data/media-manifest.json`, the sync script
and this doc live in the repo.

## Production hosting

A fresh clone has the manifest but no media files. At deploy time, hosting
must either:

1. run `node scripts/sync-media.mjs --download` (needs Drive access +
   ffmpeg) before building, or
2. upload a prebuilt `public/media/` to Supabase Storage / a CDN and serve
   the manifest paths (`/media/...`) from there.

Option 2 is preferred for repeatable deploys; option 1 is the regeneration
path whenever Drive content changes.

## Regenerating

```sh
node scripts/sync-media.mjs --download   # fetch missing originals, build all
node scripts/sync-media.mjs              # build from existing originals
node scripts/sync-media.mjs --force      # rebuild every derivative
MEDIA_JOBS=2 node scripts/sync-media.mjs # fewer parallel ffmpeg jobs
```

The script is resumable: existing derivatives and size-matching originals
are skipped, and outputs are renamed into place only on success. It reads
the Drive listing from `.media-originals/source-manifest.json` (or
`$MEDIA_MANIFEST_SOURCE`). After adding files in Drive, refresh that listing
first, then re-run — note that inserting a file mid-folder renumbers later
items, so re-upload the whole `public/media/` set after any renumbering.

## Approval before publish

Nothing reaches the public site just because it exists in Drive. Phase 6
adds the admin review step: Chetz approves each item (and supplies its real
title/category) before it is published. Until then, neutral titles keep the
manifest safe to commit and preview.
