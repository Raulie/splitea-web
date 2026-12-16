# splitea-web: context for Claude

## Status

**LIVE.** Worker `splitea-web` serves `splitea.app/*`; `splitea-web-dev` serves `dev.splitea.app/*`. Two products share one build:

1. **The share page** friends open from a share link (`/r/<id>`). Real people use it mid-split, on links made by released iOS builds.
2. **The marketing landing** at `/`, `/es/`, `/pt-br/`, `/fr/`, `/de/`, `/it/`, `/ja/`, `/ko/`, `/zh-hans/`, `/zh-hant/`.

Solid 1.9, Vite 5, Tailwind 3, TypeScript, Cloudflare Workers static assets. **This GitHub repo is public:** architecture and workflow only. Never commit secrets, keys, account details or internal ops notes.

## Owner rules

- **Production deploys need Raúl's explicit go, and a push to `main` is a production deploy.** Cloudflare Workers Builds builds and deploys `splitea-web` to `splitea.app` about a minute after every push to `main` (the commit gets a "Workers Builds: splitea-web" check on GitHub; found 2026-12-10). Dev is not connected and only changes with `npx wrangler deploy --env dev`. So: deploy dev, check it there, get his go, and only then push.
- **Node 22:** `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"`. Default node is 20; wrangler 4 refuses it, and `npm test` needs 22 too (it runs the TypeScript tests directly and finds none on 20). wrangler is not in package.json, `npx` fetches it.
- **Git:** commit only when asked. One-line messages, no body, no Co-Authored-By. Visual changes wait for Raúl to look before any commit or push.
- **No em dashes or en dashes** in any copy, any language. `grep -rnE $'\u2014|\u2013' src/views/landing src/locales index.html` (zsh) must print nothing. macOS `/usr/bin/grep` has no `-P`.
- **No explanatory comments** in new code; otherwise match the file you are in.
- **Claims must be true.** Privacy, pricing and feature copy must match the live policy (repo splitea-legal, served at `/legal/privacy`) and the code. Never "on-device", "free forever", "free trial", "no rounding", ratings, reviews or user counts. Policy changes deploy (splitea-legal) before landing copy that relies on them.
- **Localization:** every new user-facing string ships in every language the page has: the landing has 10, the share page has 22 (`src/locales/`, which adds nl, sv, da, nb, fi, pl, cs, ro, hu, el, ar and he; `i18n.ts` maps no and nn to nb, and iw to he). The four `payNote*` strings go into payment links folded to plain ASCII (`src/lib/asciiFold.ts`, Venmo rejects anything else), so a language in another script carries the English sentence for them (ja, ko, zh, ar, he, el), and a split or merchant name that folds to nothing gets the unnamed sentence; `tests/payNote.test.ts` fails when a locale's note would lose letters.
- **Right to left:** ar and he render the share page RTL. `i18n.ts` sets `dir` on `<html>` (always `ltr` on landing paths) and `t()` wraps string params in Unicode isolates; pass plain numbers (counts, rates) as numbers. Person names (`{name}`, `{payerName}`) get the isolates on every page, so a Hebrew or Arabic name keeps its punctuation in an English sentence. Share-page code uses logical properties (`ms-*`, `start-*`, `text-start`, `inset-inline-*`) or `[dir="rtl"]` rules, never bare left/right, and directional glyphs (chevrons, back arrows, list icons) take `rtl-mirror`. Avatars, the settlement ring and amounts don't mirror.

## Live-user rules (from `/Users/raulie/Workspace/Splitea/CLAUDE.md`)

- The share page renders snapshots and live ops written by every released iOS build. `src/types/snapshot.ts` and `src/types/live.ts` mirror the Swift wire format: read new fields as optional, never require one an older build doesn't send.
- Wire changes follow the transition window: workers dual-accept first, the app ships second.
- Cross-repo order: splitea-shares before web when the page needs a new endpoint; web before an iOS release whose snapshots it must render; splitea-legal before privacy copy.
- Bill math (`src/lib/moneyMath.ts`, `settlement.ts`, `currencyConversion.ts`) stays at parity with iOS to the cent.
- The item row's assignee indicator (`src/components/AssigneeIndicator.tsx`, springs in `src/lib/spring.ts`) is a port of iOS `AssignmentIndicator` in `ItemRow.swift`, matched to a frame-by-frame Simulator recording. Arrivals appear instantly; only exits (scale and fade about their own center), slides, the everyone morph and the pop animate. `spring.ts` is the closed-form SwiftUI `Spring(duration:bounce:)` (stiffness (2π/d)², damping ratio 1 - bounce), checked against SwiftUI's own values. Keep them in step when iOS changes.
- The Items card matches iOS `ItemsView.itemsSection` and `ItemRow.swift`, measured from an iPhone capture: 70pt rows, a 1pt separator inset 16pt on both sides with none under the last row, other people's items dimmed (regular name, semibold price in secondary) instead of a row highlight, and the tax rate in a 10px `tertiarySystemFill` pill shown only for mixed rates. The web has no Reset or Split Evenly button (Raúl's call, 2026-10-10).
- Short names on the Pay button and the ring caption (`src/lib/shortName.ts`) are a port of iOS `Splitea/Models/ShortName.swift`: first word, then an initial, then two words, among the people with a share plus the payer. It reads the snapshot's optional `givenName` and `familyName` before `fullName`, folds case and accents the way Foundation does (marks drop only after Latin, Greek and Cyrillic letters) and takes a whole character as the initial. The contact chips in the items view (`ContactsRow.tsx`) use `givenNameOf` from the same file, as iOS `ItemsView` does with `givenName ?? displayName`: the whole given name when the snapshot has one ("Juan Carlos" for "Dr. Juan Carlos Pérez Jr."), else the first word of `fullName`. `npm test` covers both rules. `node scripts/short-name-parity/run.mjs` compiles the Swift file from the Splitea checkout next to this repo (needs Xcode; `--swift=<path>` points elsewhere) and compares both on every code point plus a fuzz; it must print `0 differences`. Conjuncts in scripts that Unicode 16 and 17 added to the conjunct rule (Khmer, for one) split by the runtime's Unicode version, so the fuzz leaves them out.
- Summary-first visitors open the items view from the glass checklist button at the trailing end of the summary's bottom bar (iOS `checklist.unchecked` in `SavedReceiptDetailView`'s bottom bar). Per-recipient links and locked shares get it read-only: rows are inert `div`s, the "Assign Items" header and instructions hide, contacts still highlight, and Done or Back returns. The summary's bottom padding (108px plus the safe area) applies whenever that bar shows, so the Total always scrolls clear of it.

## Repo map

| Path | What |
|---|---|
| `src/index.tsx` | Boot. A prerendered landing is cleared and re-rendered (see Build) |
| `src/App.tsx` | Routes `/`, `/:lang` (filtered by `LANDING_SEGMENTS`), `/r/:shareID`, `/r/:shareID/c/:contactShortId`, `*` NotFound. Landing is `lazy()` |
| `src/views/ItemsView.tsx`, `SavedReceiptView.tsx`, `NotFound.tsx`, `src/components/` | Share page, all in `main.js`. `ItemsViewDemo` + `src/lib/demoSnapshot.ts` drive the landing hero demo. `DeviceFrame` is landing-only |
| `src/lib/` | `api.ts` (same-origin calls to splitea-shares), `socket.ts` (live relay), `payProviders.ts`, `i18n.ts`, `appStore.ts` (App Store links), `landingPaths.ts` (landing segments), `receiptPages.ts` and `receiptPdfEngine.ts` (the receipt file as images, see the bundle contract) |
| `src/locales/<code>.ts` | Share-page strings for `t()`; `en.ts` defines the keys |
| `src/views/landing/` | `Landing.tsx` (sections), `PinnedScene.tsx`, `LocalNav.tsx`, `DemoGate.tsx`, `parts.tsx`, `motion.ts`, `locales.ts`, `copy/<code>.ts`, `appStore.ts` (`PRICES`, `BEZEL_SRC`), `qr.ts` (generated), `landing.css` |
| `src/entry-landing-ssr.tsx` | SSR entry: registers the nine non-English copies (English is built in), exports `landingPages` and `renderLanding(seg)` |
| `scripts/prerender.mjs`, `scripts/gen-qr.mjs`, `scripts/landing-assets/` | Prerender; QR path for `qr.ts`; capture, encode, video, font and OG tools |
| `scripts/pdfjs-resources.mjs`, `scripts/share-mock/server.mjs` | Copies the PDF.js data files into `dist/pdfjs/<version>/`; the local share page mock |
| `worker/index.js` | Byte-range handler for `/landing/*.mp4` |
| `public/` | `_headers`, `_redirects`, `robots.txt`, `landing/`, `badges/`, `og/`, `fonts/` |

## Share-page bundle contract (never break)

- splitea-shares renders the `/r/<id>` HTML itself and loads **`/assets/main.js` and `/assets/main.css` by fixed name** (`splitea-shares/src/index.ts`). `vite.config.ts` keeps `entryFileNames: "assets/main.js"` and maps only `index.css` to `assets/main.css`; everything else stays hashed.
- `_headers` sends `Access-Control-Allow-Origin: *` and `Cross-Origin-Resource-Policy: cross-origin` on `/assets/*`; without them Safari blocks a cross-origin module load and `#root` stays empty. Keep `main.*` on the short default cache, never immutable.
- `src/index.css` locks root scroll for the share page (the Android toolbar fixes). Only `html.landing` unlocks it, set by the inline script in `index.html` (its path regex must list every landing segment) and mirrored in `Landing` `onMount`.
- `ItemsView` is shared with the landing demo (`props.demo`, no network). Any ItemsView change needs a real `/r/` regression test: assign, Continue, Pay, Mark as paid.
- The receipt file arrives in the snapshot as base64 plus a MIME type, and a PDF is the raw PDF. Browsers do not draw a PDF in an `<img>`, and iOS Safari does not fit one in an `<iframe>`, so `src/lib/receiptPages.ts` turns the file into images for all three places that show it: the summary's receipt photo, the landscape side pane in `ItemsView`, and `ReceiptViewer`. A photo is its own single page. A PDF is drawn by PDF.js (`pdfjs-dist`, pinned to an exact version) in `src/lib/receiptPdfEngine.ts`, a lazy chunk that only PDF receipts download: `cover()` is the whole first page for the summary and the pane, `pages()` are all pages for the viewer, each cut into strips of at most 4 million pixels so a long single-page online receipt stays sharp inside the iOS Safari canvas limit. When PDF.js cannot load or draw, the summary shows `ReceiptPlaceholder` and the viewer falls back to the old `<iframe>`. Only image types and PDF are ever shown; any other type gives nothing.
- PDF.js needs data files at run time (character maps, standard fonts, image decoders, color profiles). `scripts/pdfjs-resources.mjs` copies them from `node_modules` to `dist/pdfjs/<version>/` and `_headers` caches `/pdfjs/*` as immutable, which is safe because the version is in the path. The engine builds that URL from the origin of `import.meta.url`. Do not write ``new URL(`/pdfjs/${version}/`, import.meta.url)``: Vite rewrites a template literal inside that pattern into an asset lookup that comes out as `undefined`, and the only symptom is missing glyphs in some PDFs (Korean text was the case that showed it).
- Local share page without a real link: `npm run build`, then `node scripts/share-mock/server.mjs [--port=8811]` and open `/r/mock`. It serves `dist/` with a synthetic three-person bill and no live socket, so the Reconnecting pill is expected and item taps do nothing. Add `--live` for a stand-in relay (the socket opens, taps assign, and Mark as paid comes back as a `settlement.markPaid` broadcast), which is what the assign, Continue, Pay, Mark as paid check needs locally. Receipt file ids: `/r/pdf` (one page), `/r/pdf-pages` (three pages), `/r/pdf-tall` (one very long page, drawn in strips), `/r/pdf-broken` (bytes that are not a PDF: placeholder and iframe fallback), `/r/photo` (a PNG), and `/r/file` with `--receipt=<path>` for any local PDF or image. Never put a real receipt in this repo. Add `-items` to an id (`/r/pdf-items`) to leave one item unassigned, so the page opens on the items view; the side pane shows only on a touch tablet in landscape, so check it in the iPad simulator's Safari at `localhost`. The share id picks the roster, each one a short-name case for the Pay button: `/r/mock` "Pay Marisol V." (two people named Marisol), `/r/two-words` "Pay María del Carmen", `/r/name-parts` "Pay Juan C." (given and family names beat the "Dr." and "Jr." in the full name; its chip in the items view reads "Juan Carlos"), `/r/rtl-name` a Hebrew name in an English sentence, `/r/no-share` "Pay Marisol" (the other Marisol has no share, so she is no rival). Three more ids serve an amount split (`splitKind: "amount"`, stored as two stand-in items the way the app saves one): `/r/amount` titled, `/r/amount-untitled` with no title (the nav title falls back to "Split"), `/r/amount-non-latin` with a Japanese title (the payment note drops the name), `/r/amount-paid/c/3` with the third person marked as paid. An amount split reads "People" with no Expand, plain rows, a total-only summary and no items button, and is always read-only; `isAmountSplit` in `src/lib/splitKind.ts` is the one check.

**How the landing stays out of share pages:** lazy route in `App.tsx`; the `assetFileNames` rule above (landing CSS becomes `Landing-[hash].css`); the build-only `preloadLanding()` plugin in `vite.config.ts` links the landing chunk and its CSS from `index.html` only, which share pages never load; `tailwind.config.js` content excludes `./src/views/landing/**`; `landing.css` is plain CSS with no Tailwind.

## Build

`npm run build` runs, in order:
1. `tsc -b`
2. `vite build`: client to `dist/` (`main.js`, `main.css`, hashed chunks, `Landing-*.css`, the PDF.js chunk and its worker)
3. `node scripts/pdfjs-resources.mjs`: the PDF.js data files to `dist/pdfjs/<version>/`
4. `vite build --config vite.ssr.config.ts`: SSR bundle to `dist-ssr/`, with `hydratable: false`
5. `node scripts/prerender.mjs`: `dist/index.html` and `dist/<seg>/index.html` with localized title, meta, OG, canonical and hreflang, plus the landing markup in `#root[data-prerender="landing"]`; `dist/404.html` (bare shell, `noindex`); `dist/sitemap.xml`. It throws if a page lacks `lp-h1`

No hydration: `index.tsx` sees the marker, awaits `preloadLanding(seg)`, then empties `#root` and renders synchronously. Server-unsafe code needs `isServer` guards (the live demo is client-only; `motion.ts` hooks return constants on the server). `dist/` and `dist-ssr/` are gitignored; build before every deploy. The prerender writes the sitemap, so there is no `public/sitemap.xml`.

`vite.config.ts` is type-checked by `tsc -b` without `@types/node`, so it cannot import `node:fs` or `node:path`; a build step that needs Node goes in `scripts/*.mjs` and into the `build` script.

**Check after every build:**
- `grep -cE '\.(lp-|scene-|phone-shot)' dist/assets/main.css` prints `0`
- `ls dist/assets/*.css` shows `main.css` and one `Landing-*.css`
- `dist/index.html` has the landing `modulepreload` and `Landing-*.css` link
- `ls dist/pdfjs/*/` shows `cmaps`, `iccs`, `standard_fonts` and `wasm`

## Landing i18n

- `copy/en.ts` is the source and defines `type Copy = typeof en`. Each `copy/<code>.ts` is `const xx: Copy`, so `tsc` catches a missing key but not an untranslated one. **Adding or changing a string means editing all 10 copy files.**
- Headline markup: `[[word]]` is the terracotta accent (one per headline; the closing period stays outside it, in ink); `\n` is a line break. `Accent` in `parts.tsx` renders it, and `og.py` reads the same markup.
- `locales.ts`: `LANDING_LOCALES` (code, seg, hreflang, og locale, name, suggest line, badge width), copy loaders, `LandingProvider`/`useLanding`, `localizedShot` (per-language screenshots), `badgeSrc` (per-language Apple badge in `public/badges/`).
- Paths: `src/lib/landingPaths.ts` owns `LANDING_SEGMENTS`; `src/lib/i18n.ts` gives a landing path's segment priority over browser languages (after `?lang=`). The share page picks its language from `?lang=`, then `navigator.languages`.
- `PRICES` are US prices; check them against the live US storefront when pricing copy changes.
- Adding a language touches: `locales.ts` (entry + loader), `copy/`, `entry-landing-ssr.tsx`, `landingPaths.ts`, the `index.html` inline regex, `src/locales/`, the language lists in `capture.sh` and `encode.sh`, a badge, an OG image and localized captures.

## Motion rules

- Scroll-driven effects are plain CSS in `landing.css`, only inside `@media (prefers-reduced-motion: no-preference) { @supports ((animation-timeline: view()) and (animation-range: entry)) { ... } }`.
- Write the `animation` shorthand first, then `animation-timeline`, then `animation-range` (the shorthand resets them).
- Entrances use `from` keyframes only, so content is complete without JS, in Firefox and under reduced motion.
- Pinned scene (`PinnedScene.tsx`): IntersectionObservers on the trigger divs and the scene set the step. No scroll listeners, no rAF loops. No timeline on the sticky `.scene-stage`, and no `overflow: hidden|auto|scroll` on its ancestors (use `clip`).
- `reveal` (`motion.ts`) flips `data-reveal` from `pending` to `done` once; it is a no-op under reduced motion.
- No transform, filter or opacity animation on the `DeviceFrame` subtree. `content-visibility` stays off the scene and anything with a view timeline.
- The hero demo's tap fixes in `landing.css` are load-bearing; keep them together:
  - `.lp .device-app` keeps a static `translate: 0` next to the `contain: layout paint` from `index.css`. Without it, WebKit (iOS 26 and 27, likely desktop Safari) mis-hit-tests positioned children of the app's fixed layers once the page scrolls, and rows, chips and Continue stop taking taps. `contain: layout` alone fixes the taps but unclips the hidden Connecting pill and the square app corners.
  - With that translate, iOS 26.5 draws the bottom bar faded through its `backdrop-filter`, so the demo's bar scrim has no blur and an opaque background.
  - The bar root and its fixed wrapper are `pointer-events: none`, with only the contact strip and Continue wrappers `auto`, so rows showing through the 40px fade band take taps. The home-indicator inset sits on the Continue wrapper, so the solid bar still blocks taps.
  - Each trig `zoom` on `.lp .device-frame` is followed by a typed-division `zoom`. iOS 26 Safari computes the trig form as 0.05 (a 23pt phone); engines without typed division drop the second line and keep the first.
  - `.lang-suggest` hides while `.demo-done` exists (demo open on touch), and `Landing` adds a passive `touchstart` listener so iOS shows `:active` press states.
  - `.lp .device-screen` draws a black ring (2% of the screen width) that the bezel image covers. At some widths (428/430 pt, desktop) rounding leaves the screen a fraction of a pixel short of the bezel's inner edge, and without the ring a cream hairline shows there.
  - Verify demo changes on iOS Safari (Simulator), not just Chromium: the hit-testing bug is WebKit-only.

## Assets

- `public/landing/<slug>[-<seg>]-v1-<width>.avif|webp`, the bezel, and the `assign-v1` HEVC/H.264 clips with first/last stills. `/landing/*`, `/fonts/*`, `/og/*`, `/badges/*` are cached a year, immutable: changed content needs a new `-vN` name (the font went to v2). `v1` is hardcoded in `ShotPicture`, `badgeSrc`, `BEZEL_SRC`, the video paths in `Landing.tsx`, `prerender.mjs`, `index.html` and the asset scripts.
- Captures: `scripts/landing-assets/capture.sh <sim-udid> <out-dir>` launches the Splitea Dev build (`com.raulie.Splitea.dev`) with the iOS screenshot-harness flags in all 10 languages, overrides the status bar to 9:41 and blurs the receipt header on the scan shot. Use a fresh simulator with no Apple Account signed in, or a password prompt covers the app.
- The Trips shot (`trip-dc`) needs Raúl's six Washington DC receipts in the Dev app's container before capturing: `olio-e-piu.jpg`, `levain.jpg`, `pisco-y-nazca.pdf`, `unconventional.jpg`, `7th-street-burger.jpg` and `maman.jpg` in `$(xcrun simctl get_app_container <udid> com.raulie.Splitea.dev data)/Documents/ScreenshotReceipts/`. They are his real receipts and stay out of this public repo; the harness (`AppStoreLibraryFixture` in the iOS repo) holds their merchants, dates and totals. Build the Dev app with `-configuration Dev`: `Debug` produces the production bundle ID.
- The hero demo's contact photos are `public/landing/avatar-{marisol,andres,nina}-v1.webp` (168px, `cwebp -q 82`), the App Store screenshot faces `Avatar-1`, `Avatar-3` and `Avatar-4` from the iOS repo's `Preview Content`, referenced by `avatarUrl` in `src/lib/demoSnapshot.ts`. Never use `Avatar-6`: it is Raúl.
- `encode.sh <captures-dir>` writes AVIF/WebP into `public/landing/`. `video.sh <OnboardingContacts.mp4> <9:41 capture>` makes the assign clips and stills. `font.sh <Bricolage variable ttf> <version>` subsets the headline font. `pill-fonts.sh <Bricolage variable ttf> <ArchivoBlack-Regular.ttf> <JetBrainsMono[wght].ttf>` subsets the three bubble fonts (Google Fonts, OFL).
- OG images: after a build, `node scripts/landing-assets/og-pages.mjs | python3 scripts/landing-assets/og.py <captures-dir>` (needs Pillow and the TTF from `font.sh`).
- The scripts use ImageMagick (`magick`), `cwebp`, `ffmpeg` and fonttools (`pyftsubset`); `brico-800-96.ttf` and `mark.png` are gitignored and regenerated.
- After re-shooting, re-measure the pill `top` percentages in `buildSteps` (`Landing.tsx`). They are percentages of the screen (`.scene-pills` sits exactly on `.phone-shot-screen`) and mark the bubble's bottom edge, 0.6% above the top of what it points at, so a bubble never covers its target: the contact strip, the item list, the place card, a row divider, the share button, the Pay button. On the Taxes screen, languages whose subtitle wraps to two lines (es, pt-br, fr, de, it) push every row down 2.3%, which is what `TAX_ROWS` encodes; detect edges in each capture rather than eyeballing. A re-cut assign clip also needs its `tapAt` (seconds into the clip when the `late` pill appears).

## Bubbles

- `Pill` (`parts.tsx`) copies the bubbles in the App Store screenshot deck in Figma: the numbered pills of Screenshots 1 and 3 (24 pt text) and the tax bubbles of Screenshot 2 (24.84 pt, the same design scaled by 1.034906). Every value in the `.lp-pill*` rules is an em of that text size: padding, gap, badge, icon box, shadow, tracking and line height. When the deck changes, read the new values from Figma and convert; don't eyeball.
- Fonts: Bricolage Grotesque 600 for the label, Archivo Black for the tax rate, JetBrains Mono Bold for the badge digit, colors `--ink` and `--accent`. Figma renders Bricolage at an optical size equal to the font size even though its panel shows opsz 14, so `bricolage-600-text-latin-v1.woff2` keeps an opsz 12 to 32 axis and the browser's auto optical sizing reproduces it. A static opsz 14 instance comes out about 1.3% wider than the deck.
- `.lp-pill-text` `top` nudges match Figma's baseline per variant, measured on 4x exports. Chrome snaps text to whole pixels, so they are averages across subpixel positions.
- Scene bubbles scale with the phone screen: `--scene-pw` × 0.090018 for numbered pills, × 1.034906 more for tax bubbles. On very small phones a floor keeps the Settle bubbles at least 3 px apart. `PinnedScene` sets `--fit-x` so a long translation never crosses the viewport edge (10 px margin). The video toggle sits left of the phone so it never meets the "Tap a contact" bubble.

## Worker, routing, headers

- `worker/index.js` runs only for `/landing/*.mp4` (`run_worker_first`) and answers byte-range requests with `206`, which Safari needs before it plays an MP4. Every other path is served straight from the assets.
- `not_found_handling = "404-page"`: unknown paths return `dist/404.html` with a real 404, and the router shows NotFound.
- `public/_redirects`: `/get` 302s to the App Store with `ct=qr`. The landing QR (`scripts/gen-qr.mjs` writes `qr.ts`) encodes `https://splitea.app/get`; keep that path.
- Other workers own paths on the same host: splitea-shares (`/r/*`, `/p/*`, `/live/*`, `/.well-known/*`, the favicons and `apple-touch-icon.png`), splitea-id (`/id/*`), splitea-legal (`/legal/*`). Links to them, and between language pages, use `rel="external"` so the Solid router does a full load.
- Cloudflare Web Analytics is injected by Cloudflare, not this repo, and is disclosed in the policy and the landing privacy copy.

## App Store links

- Always `appStoreUrl(campaign)` from `src/lib/appStore.ts` (`APP_ID`, `PT`). Campaigns: `landing` (every landing CTA and the Smart App Banner in `index.html`), `qr` (`/get`), `share` (NotFound, the expired-link state, and splitea-shares' own links and banner). `index.html` and `public/_redirects` hardcode the same IDs; keep them in sync.
- Apple hides campaign data below 5 installs, so do not split these further.
- Never link to the unrelated "Splitea - Split Bills" app.

## Local testing

- `npm run dev`: Vite on :5173. `vite.config.ts` has no proxy, so `/r/<id>` has no backend here. `.claude/launch.json` here (gitignored) and in the Splitea repo define `splitea-web` (`npm run dev -- --host`, port 5173).
- Production-like, on Node 22: `npm run build && npx wrangler dev --local` serves `dist/` through the worker (prerender, 404, `/get`, Range).
- Share-page changes: test a real link on `dev.splitea.app/r/<id>` after a dev deploy.

## Deploy

```
cd /Users/raulie/Workspace/splitea-web
export PATH="/opt/homebrew/opt/node@22/bin:$PATH"
npm run build
npx wrangler deploy --env dev   # dev.splitea.app
npx wrangler deploy             # splitea.app, only on Raúl's go; a push to main does the same on its own
```

Verify on each host (`dev.splitea.app` for dev):
- `curl -s -A Googlebot https://splitea.app/ja/ | grep -o '<h1 class="lp-h1"><span class="lp-sr">[^<]*'` shows the prerendered Japanese headline
- `curl -sI -H "Range: bytes=0-1" https://splitea.app/landing/assign-v1.hevc.mp4` returns `206`
- An unknown path returns 404; `/get` returns 302
- A real `/r/<id>` link still boots and works

## Known follow-ups

- On a phone held in landscape, the pinned scene's phone is about 42 px wide, so the scene needs its own landscape layout.
- iOS 26 Safari doesn't scale the demo's text with `zoom`, so the hero demo's text renders about 25% large there (dates wrap, the last rows tuck under the bar). iOS 27 is fine.
- Picking a contact in the demo plays a 450ms reorder; a second contact tap within about 200ms can land on a moving chip.
- Swap `public/landing/bezel-iphone-v1.webp` (the app's onboarding bezel) for the Figma deck bezel. A new bezel image needs its screen box (`.phone-shot-screen`, `.lp .device-frame` padding) and its visible outline re-measured from the alpha channel: the shadows in `landing.css` (`.phone-shot::before`, `.lp .device-frame::before`) use those exact insets, or a cream gap shows between metal and shadow. The demo's bottom bars get the 34 pt home-indicator inset from `--home-inset` in `landing.css`.
- Share-page `notFoundBody` says "iPhone or iPad"; the app is iPhone-only (all 10 locales).
- After JS loads the landing has two `h1`s, because the demo's Assign Items title is an `h1`.
- The Assign clip shows the English app on every language page; localizing it needs nine recordings.
- `public/og/splitea-en-v1-1200x630.png` was regenerated under its old `v1` name, so caches holding the old file keep it. A bump means a new name in `og.py`, `prerender.mjs` and `index.html`.
- Possible "Made with Splitea" footer on share pages: separate deploy, with the `/r/` regression test.
- `README.md` predates the landing; this file wins where they differ.
