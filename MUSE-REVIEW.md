# CHETZ Creative Universe · Muse review

Chetana Kamble (Chetz) directed this portfolio. The earlier project notes describe previous iterations. This handoff supersedes their intro, graphics, score and media-preview instructions.

## Review the build

Use Node 22.12 or newer with npm. Run these commands at the project root.

```sh
npm install
npm run build
npm run preview
```

Open the local preview in a fresh browser profile to see the short, skippable intro. The seen flag takes priority even on the old full-intro URL. The score is original Web Audio synthesis. The intro has an explicit sound option. On the site, sound can start after a gesture and mute persists.

Check the two themes, scroll through the artwork, open each planet and the three Journal entries, and try the gallery arrows, swipe, Escape and video playback. The phone navigation includes a sound control. Test on physical iOS and Android devices before publishing. The optional query parameters `?quality=low`, `?quality=medium` and `?quality=high` override automatic quality for testing.

## Preserve production media

Keep the existing Vercel Blob rewrite in vercel.json. The 101 existing works use production URLs, so previews need internet. The original gallery files are already hosted. Vite redirects existing media requests to the same public Blob store during local preview. The scene WebPs in public/flight are compressed derivatives of Chetz’s Drive references. Include them in the build. The hemisphere textures come from the dark six-world map. The warm theme uses separate light scene artwork. No original Drive file needs to be replaced.

## Add a design locally

Run this command from the project directory, substituting the actual file path and title. Category and story are optional.

```sh
npm run import-art -- "path/to/artwork.png" "Artwork title" "Category" "Story"
npm run build
npm run preview
```

The tool accepts a still JPEG, PNG, WebP or AVIF. It appends the design to the manifest, updates the counts and writes two WebP copies into public/media/design. It does not publish, alter the original, or contact Drive. Exact repeat imports through this tool are rejected.

For new imports send Muse the updated src/data/media-manifest.json and both generated WebP files in their original folders. The media folder is Git-ignored. Muse should upload only the new copies to chetz-universe-media-prod under their matching media/design paths, verify both URLs, then publish the matching manifest. Preserve the existing filenames. Avoid regenerating the manifest from an older Drive listing because it can discard titles, stories and local imports.

This handoff contains no pending imports and makes no production change.
