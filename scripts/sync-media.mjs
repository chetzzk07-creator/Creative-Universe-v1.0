#!/usr/bin/env node
/**
 * sync-media.mjs — CHETZ CREATIVE UNIVERSE media pipeline.
 *
 * Google Drive ("CHETZ — MEDIA MASTER") is the source of truth. This script
 * turns the downloaded originals in `.media-originals/` into web-optimised
 * derivatives in `public/media/` and writes `src/data/media-manifest.json`.
 *
 * Derivatives and originals are gitignored (the GitHub connector push is
 * UTF-8-only, so binaries cannot be committed). Production hosting must run
 * this script (or upload `public/media/` to Supabase Storage / a CDN) at
 * deploy time. See docs/media-pipeline.md.
 *
 * Usage:
 *   node scripts/sync-media.mjs             # build derivatives + manifest
 *   node scripts/sync-media.mjs --download  # first fetch missing originals
 *                                           # from Drive via hatch_gws_cli
 *   node scripts/sync-media.mjs --force     # rebuild even if outputs exist
 *
 * Env:
 *   MEDIA_MANIFEST_SOURCE  path to the Drive listing JSON (array of
 *                          {id,name,mimeType,size,path,...}). Defaults:
 *                          .media-originals/source-manifest.json, then the
 *                          goals workspace hidden_files/media-manifest.json.
 *   MEDIA_JOBS             parallel ffmpeg/download jobs (default 3).
 *
 * Ordering: natural sort by filename within each Drive folder, numbered
 * sequentially. Titles are deliberately neutral ("Selected Work 01",
 * "Frame 001", "Motion 01") — real titles/categories come from Chetz's
 * admin review (approval-before-publish), never invented here, and raw
 * Drive filenames are never published.
 *
 * Resumable: existing non-empty outputs (and size-matching originals) are
 * skipped. Outputs are written to a temp file and renamed on success, so an
 * interrupted run never leaves a partial file that looks complete.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGINALS = join(ROOT, '.media-originals');
const PUBLIC_MEDIA = join(ROOT, 'public', 'media');
const MANIFEST_OUT = join(ROOT, 'src', 'data', 'media-manifest.json');
const DRIVE_CLI = '/opt/hatch/bin/hatch_gws_cli';
const JOBS = Math.max(1, parseInt(process.env.MEDIA_JOBS || '3', 10) || 3);
const FORCE = process.argv.includes('--force');
const DOWNLOAD = process.argv.includes('--download');

const SECTIONS = [
  { key: 'design', folderMatch: /01\s*—\s*SELECTED WORKS/i, pad: 2, idPrefix: 'selected-work', titlePrefix: 'Selected Work', filePrefix: '' },
  { key: 'photography', folderMatch: /02\s*—\s*PHOTOGRAPHY/i, pad: 3, idPrefix: 'frame', titlePrefix: 'Frame', filePrefix: 'frame-' },
  { key: 'motion', folderMatch: /03\s*—\s*MOTION LAB/i, pad: 2, idPrefix: 'motion', titlePrefix: 'Motion', filePrefix: '' },
];

function findSourceManifest() {
  const candidates = [
    process.env.MEDIA_MANIFEST_SOURCE,
    join(ORIGINALS, 'source-manifest.json'),
    join(homedir(), 'workspace/goals/chetz-creative-universe-portfolio-website/hidden_files/media-manifest.json'),
  ].filter(Boolean);
  for (const c of candidates) if (existsSync(c)) return c;
  throw new Error(`Drive listing not found. Set MEDIA_MANIFEST_SOURCE. Tried: ${candidates.join(', ')}`);
}

/** Build the ordered work list from the Drive listing. */
function planItems() {
  const listing = JSON.parse(readFileSync(findSourceManifest(), 'utf8'));
  const files = (Array.isArray(listing) ? listing : listing.items || [])
    .filter((f) => f.mimeType && f.mimeType !== 'application/vnd.google-apps.folder');
  const items = [];
  for (const section of SECTIONS) {
    const inSection = files
      .filter((f) => section.folderMatch.test(f.path || ''))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    inSection.forEach((f, i) => {
      const nn = String(i + 1).padStart(section.pad, '0');
      const ext = (extname(f.name) || (f.mimeType === 'video/mp4' ? '.mp4' : '.jpg')).toLowerCase();
      items.push({
        section,
        nn,
        id: `${section.idPrefix}-${nn}`,
        title: `${section.titlePrefix} ${nn}`,
        driveFileId: f.id,
        driveName: f.name, // local bookkeeping only; never written to the public manifest
        mimeType: f.mimeType,
        size: Number(f.size || 0),
        original: join(ORIGINALS, section.key, `${section.filePrefix}${nn}${ext}`),
      });
    });
  }
  return items;
}

function run(cmd, args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolvePromise(out) : reject(new Error(`${cmd} exited ${code}: ${err.slice(-600)}`)));
  });
}

/** Run async tasks with bounded concurrency; collect failures, don't abort. */
async function pool(tasks, limit) {
  const failures = [];
  let next = 0, done = 0;
  async function worker() {
    while (next < tasks.length) {
      const task = tasks[next++];
      try {
        await task.fn();
      } catch (e) {
        failures.push({ label: task.label, error: String(e.message || e) });
        console.error(`FAIL ${task.label}: ${e.message || e}`);
      }
      done++;
      if (done % 10 === 0 || done === tasks.length) console.log(`  …${done}/${tasks.length}`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return failures;
}

const nonEmpty = (p) => existsSync(p) && statSync(p).size > 0;

/** Download originals from Drive (skips files whose size already matches). */
async function downloadOriginals(items) {
  if (!existsSync(DRIVE_CLI)) throw new Error(`--download needs ${DRIVE_CLI} (Drive connector CLI not found)`);
  const tasks = items
    .filter((it) => !(existsSync(it.original) && statSync(it.original).size === it.size))
    .map((it) => ({
      label: `download ${it.id}`,
      fn: async () => {
        mkdirSync(dirname(it.original), { recursive: true });
        const tmp = `${it.original}.part`;
        await run(DRIVE_CLI, ['drive', 'files', 'get',
          '--params', JSON.stringify({ fileId: it.driveFileId, alt: 'media' }),
          '--output', tmp]);
        if (it.size && statSync(tmp).size !== it.size)
          throw new Error(`size mismatch: got ${statSync(tmp).size}, expected ${it.size}`);
        renameSync(tmp, it.original);
      },
    }));
  console.log(`Downloading ${tasks.length} originals (${items.length - tasks.length} already present)…`);
  return pool(tasks, JOBS);
}

/** Probe original dimensions (rotation-corrected), duration, audio presence. */
async function probe(path) {
  const out = await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path]);
  const data = JSON.parse(out);
  const video = (data.streams || []).find((s) => s.codec_type === 'video');
  if (!video) throw new Error(`no video/image stream in ${path}`);
  const rotation = Number(
    (video.side_data_list || []).find((s) => s.rotation !== undefined)?.rotation ??
    video.tags?.rotate ?? 0);
  const swap = Math.abs(rotation) % 180 === 90;
  return {
    width: swap ? video.height : video.width,
    height: swap ? video.width : video.height,
    durationSec: data.format?.duration ? Number(data.format.duration) : null,
    hasAudio: (data.streams || []).some((s) => s.codec_type === 'audio'),
  };
}

/** Run ffmpeg writing to a temp file, then rename into place. Skips existing. */
async function ffmpegTo(args, outPath, format) {
  if (!FORCE && nonEmpty(outPath)) return 'skipped';
  mkdirSync(dirname(outPath), { recursive: true });
  const tmp = `${outPath}.part`;
  try {
    await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args, '-f', format, tmp]);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
  renameSync(tmp, outPath);
  return 'built';
}

const even = (n) => Math.max(2, Math.round(n / 2) * 2);

/** Fit within a bounding box, preserve aspect, never upscale, even dims. */
function fitBox(w, h, maxW, maxH) {
  const scale = Math.min(1, maxW / w, maxH / h);
  return [even(w * scale), even(h * scale)];
}

async function buildDerivatives(items) {
  const tasks = [];
  for (const it of items) {
    const dir = join(PUBLIC_MEDIA, it.section.key);
    const base = `${it.section.filePrefix}${it.nn}`;
    if (it.section.key === 'motion') {
      it.posterPath = join(dir, `${base}-poster.webp`);
      it.videoPath = join(dir, `${base}.mp4`);
      it.poster = `/media/motion/${base}-poster.webp`;
      it.video = `/media/motion/${base}.mp4`;
      tasks.push({
        label: `${it.id} poster+video`,
        fn: async () => {
          const meta = await probe(it.original);
          Object.assign(it, meta);
          const seek = meta.durationSec > 10 ? 1 : Math.max(0, (meta.durationSec || 0) * 0.1);
          await ffmpegTo(
            ['-ss', String(seek), '-i', it.original, '-frames:v', '1',
             '-vf', "scale='min(854,iw)':-2", '-map_metadata', '-1',
             '-c:v', 'libwebp', '-quality', '80'],
            it.posterPath, 'webp');
          // "720p": landscape fits 1280×720, portrait fits 720×1280.
          const [w, h] = meta.width >= meta.height
            ? fitBox(meta.width, meta.height, 1280, 720)
            : fitBox(meta.width, meta.height, 720, 1280);
          await ffmpegTo(
            ['-i', it.original, '-vf', `scale=${w}:${h}`, '-map_metadata', '-1',
             '-c:v', 'libx264', '-crf', '26', '-preset', 'medium', '-pix_fmt', 'yuv420p',
             ...(meta.hasAudio ? ['-c:a', 'aac', '-b:a', '96k'] : ['-an']),
             '-movflags', '+faststart'],
            it.videoPath, 'mp4');
        },
      });
    } else {
      it.thumbPath = join(dir, `${base}-thumb.webp`);
      it.largePath = join(dir, `${base}-large.webp`);
      it.thumb = `/media/${it.section.key}/${base}-thumb.webp`;
      it.large = `/media/${it.section.key}/${base}-large.webp`;
      tasks.push({
        label: `${it.id} thumb+large`,
        fn: async () => {
          const meta = await probe(it.original);
          Object.assign(it, meta);
          // scale=min(cap,iw):-2 preserves aspect and never upscales;
          // ffmpeg autorotates EXIF orientation before scaling.
          await ffmpegTo(
            ['-i', it.original, '-frames:v', '1', '-vf', "scale='min(640,iw)':-2",
             '-map_metadata', '-1', '-c:v', 'libwebp', '-quality', '78'],
            it.thumbPath, 'webp');
          await ffmpegTo(
            ['-i', it.original, '-frames:v', '1', '-vf', "scale='min(1400,iw)':-2",
             '-map_metadata', '-1', '-c:v', 'libwebp', '-quality', '82'],
            it.largePath, 'webp');
        },
      });
    }
  }
  console.log(`Building derivatives for ${items.length} items (${JOBS} parallel jobs)…`);
  return pool(tasks, JOBS);
}

function writeManifest(items) {
  const complete = items.filter((it) =>
    it.section.key === 'motion'
      ? nonEmpty(it.posterPath) && nonEmpty(it.videoPath)
      : nonEmpty(it.thumbPath) && nonEmpty(it.largePath));
  const counts = { design: 0, photography: 0, motion: 0, total: complete.length };
  for (const it of complete) counts[it.section.key]++;
  const manifest = {
    generatedAt: new Date().toISOString(),
    counts,
    items: complete.map((it) => {
      const base = {
        id: it.id,
        section: it.section.key,
        title: it.title,
        driveFileId: it.driveFileId,
        width: it.width ?? null,
        height: it.height ?? null,
      };
      return it.section.key === 'motion'
        ? { ...base, poster: it.poster, video: it.video, durationSec: it.durationSec ? Math.round(it.durationSec * 10) / 10 : null }
        : { ...base, thumb: it.thumb, large: it.large };
    }),
  };
  mkdirSync(dirname(MANIFEST_OUT), { recursive: true });
  writeFileSync(MANIFEST_OUT, JSON.stringify(manifest, null, 2) + '\n');
  return { counts, incomplete: items.filter((it) => !complete.includes(it)) };
}

async function main() {
  const items = planItems();
  const bySection = {};
  for (const it of items) bySection[it.section.key] = (bySection[it.section.key] || 0) + 1;
  console.log(`Planned: ${JSON.stringify(bySection)} (${items.length} total)`);

  let failures = [];
  if (DOWNLOAD) failures = failures.concat(await downloadOriginals(items));

  const missing = items.filter((it) => !nonEmpty(it.original));
  if (missing.length) {
    console.error(`${missing.length} originals missing from .media-originals/ (run with --download): ` +
      missing.slice(0, 10).map((i) => i.id).join(', ') + (missing.length > 10 ? ', …' : ''));
    failures = failures.concat(missing.map((i) => ({ label: i.id, error: 'original missing' })));
  }
  const present = items.filter((it) => nonEmpty(it.original));
  failures = failures.concat(await buildDerivatives(present));

  const { counts, incomplete } = writeManifest(items);
  console.log(`Manifest: ${MANIFEST_OUT}`);
  console.log(`Counts: ${JSON.stringify(counts)}`);
  if (incomplete.length) console.error(`Incomplete (excluded from manifest): ${incomplete.map((i) => i.id).join(', ')}`);
  if (failures.length) {
    console.error(`${failures.length} failure(s):`);
    for (const f of failures) console.error(`  - ${f.label}: ${f.error}`);
    process.exitCode = 1;
  } else {
    console.log('Done — all derivatives built.');
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
