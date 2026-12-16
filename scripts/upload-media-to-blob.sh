#!/usr/bin/env bash
# Upload optimised media derivatives (public/media) to the public Vercel Blob
# store "chetz-universe-media", preserving paths as media/<section>/<file>.
# Requires BLOB_READ_WRITE_TOKEN in the environment (from the Blob store).
# After upload, set the /media rewrite in vercel.json to:
#   https://<store-id>.public.blob.vercel-storage.com/media/$1
set -euo pipefail
cd "$(dirname "$0")/.."
: "${BLOB_READ_WRITE_TOKEN:?Set BLOB_READ_WRITE_TOKEN from the Vercel Blob store}"
find public/media -type f | sort | while read -r f; do
  pathname="media/${f#public/media/}"
  echo "PUT $pathname"
  npx -y vercel@latest blob put "$f" --pathname "$pathname" --access public --force --multipart
done
echo "Done. Verify a file, e.g. https://<store-id>.public.blob.vercel-storage.com/media/design/01-thumb.webp"
