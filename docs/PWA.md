# Installation and offline use

Run `npm run build` and `npm start` to test the production PWA. The build generates `public/sw.js` from `scripts/sw-template.js` and the Next.js build assets. Deploy the generated file alongside the build. Development mode deliberately does not register a worker. Use HTTPS in deployment or localhost for local testing.

The manifest uses the approved W emblem in 192px and 512px PNGs, plus a padded maskable icon. Replace the files in `public/icons` and update `app/manifest.ts` when the artwork changes. The manifest requests portrait orientation and standalone display. Browsers may choose their own window and orientation behavior.

## Cache and data

The worker precaches the public application pages, Decision Mode, the offline title shell, local artwork and versioned Next.js static assets. The first online visit must finish installing the worker before offline launch works. Navigation tries the network and falls back to the cached page. Offline links use document navigation because Next.js client navigation needs server responses. Saved title details are read from IndexedDB through the existing guest library.

API responses, external images, TMDb data and credentials are never cached by the worker. Remote posters may be unavailable offline. Search, fresh metadata, streaming preferences and availability refresh require a connection. Collection, playlists, saved metadata, edits and local filters remain available. Browser storage can be cleared or evicted and has no cloud backup.

An updated worker waits for the user to choose Update and refresh. Activation preserves IndexedDB and retains the previous shell cache for existing tabs. Older shell caches are removed on later activation. Other tabs may need a refresh after multiple updates. Network status uses browser online/offline events, which do not guarantee internet or TMDb reachability.

## Verification

After building, run `npm run test:pwa` with Edge installed. Set `NEOLIST_BROWSER` to another supported Playwright Chromium channel if needed. The test uses an isolated browser profile and a controlled server disconnection, checks the manifest and Chromium installability diagnostics, and exercises offline navigation, editing, reconnection and worker activation. Browser installation and standalone launch depend on browser and OS support. Android and Safari behavior require testing on those platforms. Safari offers Add to Home Screen on supported versions, with platform-specific limitations.
