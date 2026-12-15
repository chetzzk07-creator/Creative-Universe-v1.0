# Google Drive Sync Architecture — CHETZ CREATIVE UNIVERSE

Status: **agreed design, implemented in Phase 6** (after homepage preview approval).
This document is the contract the implementation must satisfy. No part of the
sync system is faked in the UI before it genuinely works.

## Principle

Google Drive is the **source of truth** for media. Chetz should never edit
website code to add, edit or delete content. Only the specifically approved
folders inside `CHETZ — MEDIA MASTER` are synchronised — never the whole
Drive, never private or unrelated files:

| Drive folder | Website destination |
|---|---|
| `01 — SELECTED WORKS` | Design Galaxy |
| `02 — PHOTOGRAPHY` | Photography World |
| `03 — MOTION LAB` | Motion Moon |
| `04 — DIGITAL PLAYGROUND` | Future Lab |
| `05 — JOURNAL` | Journal |
| `06 — BRAND ASSETS/*` | Brand assets (admin-managed) |
| `07 — DOCUMENTS` | Admin only, never published automatically |

Verified inventory at design time (15 Dec 2026): 13 selected-work images,
72 photography images, 16 motion videos — 101 files, ~475 MB. Originals are
far too large to serve directly, which is why optimisation is part of sync.

## How synchronisation runs

1. **Scheduled reconciliation** approximately every 5 minutes (Vercel Cron or
   Supabase scheduled function invoking the sync worker).
2. **Drive change notifications** (push channel) where supported, as a
   low-latency trigger; the scheduled reconciliation remains the fallback and
   the source of correctness.
3. **Manual "Sync Now"** button in the private admin dashboard.

Every run is **idempotent**, keyed by Drive file ID: re-running a sync never
creates duplicate gallery entries. Each run records start/end time, counts
(new / updated / deleted / unchanged), and errors.

## Lifecycle of a file

### Added
Detected → optimised derivatives generated (WebP/AVIF at multiple sizes for
images; transcoded web video + poster frame for video; thumbnails for admin)
→ stored in CDN object storage (Supabase Storage or Cloudflare R2) → inserted
as **pending** in the admin dashboard → Chetz reviews title, category,
description and visibility → **publish only after approval**. Unapproved media
never appears publicly.

### Edited / replaced / renamed
Detected via Drive `modifiedTime` / MD5 checksum change → derivatives
regenerated → existing record updated **in place** (same ID, no duplicates) →
titles, descriptions and categories preserved. If the content change is
material, the item is marked **pending review** again before the new version
goes public; the previously approved version stays live until then.

### Deleted
Detected by absence in reconciliation (or trash event) → website item
**unpublished automatically** and soft-deleted/archived: gallery entry removed
(no broken images/links), action recorded in sync history, metadata and
derivative backups retained for a recoverable period — never silently
destroyed. Admin can restore from archive.

## Safety rules (non-negotiable)

1. Drive originals remain untouched; sync is read-only against Drive.
2. Unapproved files never appear publicly.
3. Deleting a Drive file never silently destroys historical metadata/backups.
4. A failed sync never empties a gallery: published content stays available
   until a **successful** sync confirms a change. Partial failures abort the
   destructive phase of that run.
5. Only approved `MEDIA MASTER` folders are read.
6. OAuth credentials, refresh tokens and service secrets live **server-side
   only** (environment variables / secret store). Nothing secret ships in
   front-end code. Raw Drive URLs are never exposed to visitors; media is
   served from optimised CDN derivatives.
7. Expired tokens, API rate limits and transient network errors are retried
   with backoff and surfaced in the admin sync log — not hidden.

## Data model sketch (Supabase)

```text
media_items
  id uuid pk
  drive_file_id text unique        -- idempotency key
  collection text                  -- selected-works | photography | motion | ...
  drive_name text
  title text                       -- set by Chetz in admin, never invented
  description text
  category text
  mime_type text
  drive_modified_at timestamptz
  drive_md5 text
  status text                      -- pending | approved | published |
                                   -- unpublished | rejected | archived
  derivative_urls jsonb            -- {thumb, small, medium, large, poster, video}
  width int, height int, duration_seconds numeric
  sort_order int
  first_seen_at timestamptz
  last_synced_at timestamptz
  archived_at timestamptz

sync_runs
  id uuid pk
  started_at timestamptz, finished_at timestamptz
  trigger text                     -- schedule | push | manual
  status text                      -- running | success | partial | failed
  new_count int, updated_count int, deleted_count int
  error_log jsonb

admin_users  (Supabase Auth; only authorised administrators)
```

Row Level Security: public reads only `status = 'published'` rows and their
derivative URLs; all writes require an authenticated admin; the sync worker
uses a server-side service role.

## Admin dashboard capabilities

Preview new media · approve / reject · publish / unpublish · edit title,
description, category · archive / restore · reassign to another planetary
section · view sync status, last successful sync, counts and error logs ·
trigger manual sync. No fake analytics, no dummy buttons.

## Credentials required (Phase 6, Chetz creates/approves)

- Google Cloud project + OAuth client (Drive read-only scope) with the
  production redirect URI; refresh token stored server-side.
- Supabase project (database, auth, storage).
- Vercel project (hosting, cron, environment variables).

See `.env.example` for variable names. Values are never committed.
