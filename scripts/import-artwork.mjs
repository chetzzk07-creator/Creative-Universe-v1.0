import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile, rename, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const [source, title, category, story] = process.argv.slice(2).map((s) => s.trim());
if (!source || !title) {
  console.error('Usage: npm run import-art -- "file.png" "Artwork title" ["Category"] ["Story"]');
  process.exit(1);
}
const root = fileURLToPath(new URL('../', import.meta.url));
const file = join(root, 'src/data/media-manifest.json');
const input = await readFile(source);
const id = 'art-' + createHash('sha256').update(input).digest('hex').slice(0, 16);
const image = sharp(input, { limitInputPixels: 80000000 }).rotate();
const meta = await image.metadata();
if (!['jpeg', 'png', 'webp', 'avif', 'heif'].includes(meta.format) || (meta.pages ?? 1) > 1)
  throw Error('Choose a single still image in JPEG, PNG, WebP or AVIF format.');
const lock = file + '.lock';
await writeFile(lock, '', { flag: 'wx' });
const temp = file + '.' + process.pid + '.tmp';
const created = [];
try {
  const manifest = JSON.parse(await readFile(file, 'utf8'));
  if (manifest.items.some((item) => item.id === id))
    throw Error('Already imported. The gallery was left unchanged.');
  const dir = join(root, 'public/media/design');
  await mkdir(dir, { recursive: true });
  const entry = { id, section: 'design', title, category, story };
  for (const [variant, size] of [
    ['thumb', 640],
    ['large', 2100],
  ]) {
    const name = id + '-' + variant + '.webp';
    const { data, info } = await image
      .clone()
      .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: variant === 'thumb' ? 82 : 90 })
      .toBuffer({ resolveWithObject: true });
    const out = join(dir, name);
    await writeFile(out, data, { flag: 'wx' });
    created.push(out);
    entry[variant] = '/media/design/' + name;
    if (variant === 'large') {
      entry.width = info.width;
      entry.height = info.height;
    }
  }
  const index = manifest.items.findLastIndex((i) => i.section === 'design');
  manifest.items.splice(index + 1, 0, entry);
  manifest.counts.design = manifest.items.filter((i) => i.section === 'design').length;
  manifest.counts.total = manifest.items.length;
  manifest.generatedAt = new Date().toISOString();
  await writeFile(temp, JSON.stringify(manifest, null, 2) + '\n');
  await rename(temp, file);
  console.log(
    'Imported locally. Send the updated manifest and these web copies to Muse for Blob publishing:',
    created,
  );
} catch (e) {
  for (const path of created) await rm(path, { force: true });
  throw e;
} finally {
  await rm(temp, { force: true });
  await rm(lock, { force: true });
}
