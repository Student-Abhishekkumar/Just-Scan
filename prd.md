# PRD: Just Scan

Draft, 25 December 2026

## Overview

A mobile app that scans paper documents with the phone camera and saves them as PDFs. Files stay on the device. Android comes first, and iOS may follow.

## Problem

People often need a clean PDF of an ID, receipt, form or notes, and only have a phone. The app should do this in a few taps, without an account.

## Target users

- Students sharing notes and assignments
- People submitting forms and ID copies
- Small business owners keeping receipts and bills

## Goals

- Scan and share a PDF in under one minute
- Work offline after the scanner's first-time download
- Never lose a saved document
- Cost nothing to develop beyond optional store fees

## Version 1 features

| Feature | Done when |
| --- | --- |
| Scan | User can capture one or more pages, with edge detection and cropping |
| Create PDF | Scanned pages become one PDF in the correct order |
| Save | PDF is still there after the app restarts |
| Document list | Shows name, date and page count, newest first |
| Open | User can view a saved PDF |
| Rename | New name is saved |
| Delete | App asks for confirmation first |
| Share | PDF can be sent through the phone's share menu |

## Core scanner features

These are also part of version 1.

| Feature | How it is built |
| --- | --- |
| Auto edge detection and capture | Scanner screen |
| Manual crop and rotate | Scanner screen |
| Filters: auto, grayscale and others | Scanner screen |
| Multi-page scanning | Scanner screen |
| Import from gallery | Scanner screen if the system scanner offers it (the `expo-camera` wrapper exposes no gallery option), otherwise added separately in the page editor |
| Add, retake, delete and reorder pages later | Our page editor |
| PDF quality: small, medium or original | Our code, resizing images before PDF creation |
| Page size: A4, Letter or fit to image | Our PDF settings |
| Export pages as images | Our code and the share menu |
| Search by name and sort by date | Document list |

Each feature must be tested on a real phone, because the scanner screen differs between Android and iOS.

## Not in version 1

- Searchable text inside the PDF file, and cloud AI such as summaries
- Cloud backup and user accounts
- Signatures and password protection
- Merging and compressing PDFs
- Ads and paid plans

## Main user flow

1. Open the app and see saved documents.
2. Tap Scan.
3. Capture pages and adjust the crop.
4. Confirm, and the PDF is saved with a default name.
5. Share, rename or go back to the list.

## Quality requirements

- Cancelling a scan returns to the list without an error.
- Low storage or a failed save shows a clear message.
- A 20-page scan completes without crashing on a budget Android phone.
- Documents are not uploaded anywhere. Any future upload needs the user's consent.

## AI features

All AI runs on the phone with ML Kit, so it costs nothing per use and no document is uploaded.

| Feature | Done when |
| --- | --- |
| Smart cleanup | Scanner removes stains, shadows and fingers |
| Extract text (OCR) | User can copy text from a scan in English or Hindi |
| Suggested name | App proposes a file name from the text, and the user can change it |
| Search inside documents | Typing a word finds scans that contain it |

Smart cleanup comes with the scanner's full mode on Android. Note: `expo-camera`'s scanner wrapper does not expose the ML Kit scanner mode, so cleanup/filter behaviour is whatever the system scanner screen provides — verify on a real phone in Milestone 1. Text recognition uses `@react-native-ml-kit/text-recognition` with its Latin and Devanagari scripts. The recognized text is saved in SQLite.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Expo (React Native) with TypeScript |
| Navigation | Expo Router |
| UI | React Native Paper |
| Scanning | `expo-camera` built-in document scanner (`CameraView.scanDocumentAsync`, Expo SDK 58): ML Kit Document Scanner on Android, VisionKit on iOS. Replaces `react-native-document-scanner-plugin` (unmaintained; same native scanners underneath) |
| PDF creation | Scanner's own PDF first (`requestPdf: true` → `pdfUri`) for unedited scans; `expo-print` rebuild from page images when the scanner returns no PDF, and for edited/rebuilt PDFs (Milestone 5) |
| PDF viewing | react-native-pdf (needs a development build) |
| Storage | expo-file-system (new `File`/`Directory`/`Paths` API, SDK 54+ — not `/legacy`) and expo-sqlite |
| Sharing | expo-sharing |
| Version control | Git and GitHub |

## Architecture

```
src/app/            screens (Expo Router) — UI only, no native calls
  |
src/services/       the only layer that calls native libraries
  |- scanner.ts     expo-camera: CameraView.scanDocumentAsync
  |                 (isDocumentScannerAvailable checked first, so
  |                  "unavailable" and "user cancelled" stay separate;
  |                  requestPdf: true for the scanner's own PDF)
  |- pdf.ts         scanner PDF for unedited scans; expo-print
  |                 rebuild from page images otherwise / after edits
  |- share.ts       expo-sharing
  |- documents.ts   (Milestone 2+) saving, list, rename, delete
  |- ocr.ts         (Milestone 6+) ML Kit text recognition
src/db/             (Milestone 2+) SQLite schema and queries (expo-sqlite)
src/theme/          colors and fonts (React Native Paper theme)
src/components/     cards, dialogs, empty state

Native libraries (never imported by screens):
expo-camera, expo-print, expo-file-system (new File/Paths API),
expo-sqlite, expo-sharing, react-native-pdf (Milestone 3+)
```

Screens never call the native libraries directly, so a library can be replaced in one place.

Suggested folders:

```
src/
  app/          screens
  components/   cards, dialogs, empty state
  services/     scanner, pdf, documents
  db/           SQLite schema and queries
  theme/        colors and fonts
```

## UI libraries and GitHub sources

Use React Native Paper for version 1. It gives ready-made Material Design components, so there is less to build. Do not mix it with a second component kit.

| Source | Use it for |
| --- | --- |
| React Native Paper | Buttons, cards, dialogs, app bar (recommended) |
| gluestack-ui | Alternative: copy-in components with Tailwind styling |
| React Native Reusables | Alternative: shadcn-style components |
| Expo vector icons | Icons |
| Reanimated | Smooth animations, later |
| react-native-pdf | Viewing saved PDFs |
| expo-camera scanner (Expo docs) | `CameraView.scanDocumentAsync` options and result shape |

### UI kit research (27 Dec 2026, 4 research agents, official sources)

Hard rule applied: free only — no paid kits/subscriptions.

| Kit | Verdict | Why |
| --- | --- | --- |
| Tamagui core (MIT) / Takeout | Reject for now | Core free, but Takeout Pro ~$499 paid and Takeout Free archived/backend-heavy; no FAB/Searchbar/Appbar/Chip; compiler beta; no Android/SDK 58 evidence. Revisit only if a web target becomes real |
| gluestack-ui v5 free (MIT) | Pilot only, not wholesale | $0 core is complete enough, but its NativeWind v5 engine is still rc/preview (docs pin preview.4); no Searchbar/Segmented/Appbar; high rewrite effort |
| NativeWindUI | Reject | Needed components (Card/Search/Segmented/TextField/menus) are paid ($99/qtr–$299); SDK 54repo, unverified on 58 |
| Appetite UI | Partial candidate (free MIT base only) | Full kit $129 paid/reject; free base covers Button/TextInput only. Exact SDK 58/RN 0.88 match is its strength |
| HeroUI Native Pro | Reject (paid $299/$399) | Violates free rule; Pro components licence-gated |
| HeroUI Native free core (Apache-2.0) | **Best migration candidate if migrating** | Explicit Expo SDK 58/RN 0.88 support, actively maintained (v1.1.2, Dec 2026), free MCP/skills. Cost: medium migration, Uniwind/Tailwind v4 adoption, custom Appbar/FAB/Segmented/ProgressBar. Needs a spike to confirm New Architecture behaviour on device |
| Instamobile/Dopebase templates | Reject | Paid one-product licences, SDK 56 CLI codebase, backend bloat; extracting screens legally murky |

Decision (27 Dec 2026): **No full UI migration.** The developer
declined replacing the Paper UI. A HeroUI migration was built on
branch `ui-heroui` (not merged, abandoned) to evaluate it; the
production UI remains React Native Paper with the Ink & Paper
design tokens already applied. Revisit only on explicit request.

## Success measures

Proposed targets for testing, to be revised after real use:

- At least 9 of 10 testers scan and share a PDF without help
- No lost documents during testing

## Milestones

1. Scan to PDF working on a real phone
2. Saving and document list
3. Open, rename, delete and share
4. Design and error handling
5. Testing with users, then release

## Product decisions

- Name: Just Scan
- Android package id: `com.studentabhishekkumar.justscan` (GitHub username `Student-Abhishekkumar` lowercased, hyphen removed — hyphens are invalid in a package id)
- What sets it apart: no ads
- Release: APK published on GitHub Releases

## Storage

All data stays on the phone, so no server or cloud storage is needed.

| Data | Where it is kept |
| --- | --- |
| PDF files | The app's private document folder, using expo-file-system |
| Name, date, page count, file path | SQLite, using expo-sqlite |

Page images are also kept in the app's folder, so pages can be edited and the PDF rebuilt later.

Uninstalling the app deletes this data. Users should share or export any PDF they need to keep.

## Version 2

Gate: Version 2 work starts only after Version 1 is tested on a
real phone and released. Until then this section is a plan, not
code. All Version 2 features must be offline and free, with no
ads, backend, login or tracking.

| # | Feature | Done when | Feasibility (checked Dec 2026) |
| --- | --- | --- | --- |
| 1 | Merge and split PDFs; import existing PDFs | Imported PDF appears in the list; merge/split produce correct page order/count; encrypted inputs fail with a clear message | Merge/split unencrypted PDFs with `pdf-lib` (pure JS, free) is reliable. `pdf-lib` cannot read encrypted PDFs. Imported PDFs have no stored page images unless pages are rendered (no free RN renderer — Android `PdfRenderer` would need a custom native module) |
| 2 | Compress PDFs | Smaller file at chosen quality, still readable | Reliable for scans: resize/re-encode page images and rebuild. Limited for imported PDFs (existing PDF images cannot be re-compressed without rendering them) |
| 3 | Folders and favorites | Documents can be moved to folders, marked favorite, filtered | Pure SQLite schema change; no new library. Reliable |
| 4 | Signatures | User draws a signature, places it on a page, saved PDF shows it | Feasible: capture signature as PNG, stamp with `pdf-lib`. This is a picture of a signature, not cryptographic signing — must be labelled as such in the UI |
| 5 | Password-protected PDFs | Protected PDF opens only with the password in other viewers | **Blocked**: `pdf-lib` cannot write encrypted PDFs. Paid SDKs violate the free rule. A claimed free native option (`@doko/react-native-pdf-editor`, AES-256) must be compatibility- and license-checked before any promise is made |
| 6 | App lock (fingerprint or PIN) | App locks on reopen; unlocks with enrolled fingerprint or PIN | Official Expo modules for SDK 58: `expo-local-authentication` + `expo-secure-store` (PIN stored only as hash). Free/offline. Known issue: biometric availability can misreport on Android ≤10 — must test on the target phone |
| 7 | Searchable text inside PDFs, including Hindi | PDF text can be found/copied in other viewers, English and Hindi | English invisible text layer via `pdf-lib`: feasible. Hindi: `pdf-lib` drops shaping/GPOS positioning, so Devanagari conjuncts/matras come out wrong without an embedded Devanagari font plus a shaping-aware layout — unreliable for free today. Hindi text stays searchable inside the app (SQLite); in-PDF Hindi layer only if an on-device test passes |
| 8 | Export and restore a backup file | One backup file restores all documents, page images and details on a fresh install | Feasible with a native zip library in a dev build (e.g. `react-native-zip-archive`) or an SAF folder export. Restore must validate a manifest (version + file list) before touching existing data |

Building order (one feature at a time, each tested on a real
phone and committed before the next): 1 → 2 → 3 → 8 → 4 → 6 → 7
(English layer first) → 5 only if a free, reliable library
verifies. Features 5 and the Hindi part of 7 may be dropped or
descoped by decision, recorded here, before building.

Upgrade safety (hard requirement): updating from Version 1 must
not lose any documents. Same package id
(`com.studentabhishekkumar.justscan`) and same signing key,
higher version code, additive-only SQLite migrations, unchanged
file layout. Tested on a real phone holding Version 1 documents
before the Version 2 APK is published.

Release (Version 2):

- Signed APK (not AAB), same package id and signing key as
  Version 1, higher version number, published as v2.0.0 in
  GitHub Releases with short release notes. Signing keys stay
  out of code and Git (EAS-held or local `*.jks`, git-ignored).
- The GitHub repository is currently private; its downloads are
  not public. Making the repo (or a release) public needs an
  explicit decision first.
- Android developer verification: distributing APKs outside
  Google Play falls under Google's Android Developer Console
  verification (identity check; a limited-distribution account
  for sharing to up to 50 devices without a government ID was
  announced for students/hobbyists). Protections for unverified
  sideloading began Sep 2026 in select regions and expand
  globally on certified devices in 2027. Own-phone installs via
  USB/ADB during development are not the blocked path; public
  GitHub Releases distribution may need the developer to
  register/verify before users can install without warnings.
  The developer does this in their own browser/sign-in — never
  via shared passwords or tokens.

## Production-readiness gap analysis (25 Dec 2026)

Verified against the code at `ef88a6d` (6 source files, single
scan screen) and the npm registry on this date. Library status
below is the latest version published at check time. Rules for
every proposal: free/offline only, no ads/backend/login/
tracking/analytics, documents stay on-device, no dependency
added without an SDK 58 compatibility check, existing documents
and backward compatibility preserved.

Installed baseline: expo 58.1.5 / RN 0.88.2 / React 19.3,
expo-router, expo-camera 58.0.15, expo-print, expo-sharing,
expo-file-system (new API), react-native-paper, dev-client.
SDK 58 template targets: minSdk 24, targetSdk 36, compileSdk 37.

### 1. Scanning and image processing

| Gap | Why | Ver | Library / native (maintenance checked) | Risks |
| --- | --- | --- | --- | --- |
| On-device test of scanner screen (auto-capture, manual crop, filters, retake, page limit) | PRD V1 features live in the ML Kit/VisionKit UI; `expo-camera` exposes only `requestPdf` + iOS quality | V1 gate | Built-in `expo-camera` (58.0.15, current) | Unknown until tested; determines scope below |
| Fallback capture when scanner unavailable (no Play Services) | Current code only shows an error; PRD goal "never lose a scan" and budget phones without GMS | V1.5 | `expo-camera` `takePictureAsync` + `expo-image-manipulator` crop (58.0.16, Oct 2026) | Own edge-detect/crop UI is a large build; only basic capture+crop promised |
| Gallery import | PRD V1 core feature; `expo-camera` wrapper has no gallery option (native ML Kit API has `setGalleryImportAllowed`, not exposed) | V1 import; edge-detect only if scanner UI offers it | `expo-image-picker` 58.0.10 (Oct 2026) copies photo to app storage; no edge detection | Imported photos are un-cropped until editor crop exists |
| Rotate/crop/resize page images | Page editor + PDF quality/size need it without the scanner | V1 | `expo-image-manipulator` 58.0.16 (official Expo) | Re-encode loses EXIF; keep originals untouched, derive edited copies |
| Grayscale/mono filter | Listed in PRD filters; manipulator has no grayscale | V1.5 | `@shopify/react-native-skia` 2.14.0 (Oct 2026, heavy) or native filter module | Skia adds large native surface; prefer only if a lighter path fails |

### 2. PDF creation and editing

| Gap | Why | Ver | Library / native | Risks |
| --- | --- | --- | --- | --- |
| Page editor: add, retake, delete, reorder, then rebuild | PRD V1 core; impossible today because pages live only in cache | V1 | Own UI over stored page images + existing `expo-print` rebuild in `services/pdf.ts` | Rebuild path memory (see §8); order/index bugs lose pages |
| PDF quality small/medium/original | PRD V1; scanner PDF quality is fixed by ML Kit | V1 | `expo-image-manipulator` resize/JPEG quality before rebuild | Downscale too far hurts print/OCR; defaults must be tested |
| Page size A4/Letter/fit-to-image | PRD V1; `expo-print` has one width/height per PDF and letterboxes (`object-fit: contain`) | V1 Letter/A4; fit-to-image V1.5 | `expo-print` (installed) for fixed sizes; per-page sizes need the V2 `pdf-lib` path | "Fit" per page cannot be done in one print job |
| Landscape pages | Fixed portrait A4 page squashes/letterboxes landscape scans | V1.5 | `expo-print` per-PDF orientation is print-engine dependent; `pdf-lib` (1.17.1, dormant since 2021 but stable pure JS) per-page sizes | Mixed-orientation docs need pdf-lib rebuild |
| 20-page rebuild reliability | PRD quality bar: 20-page scan on budget phone; base64 HTML is the risky path | V1 gate | Fallback candidate `react-native-images-to-pdf` 0.2.1 (2023 — old, must re-verify vs RN 0.88) or scanner's own PDF | Dormant lib risk; decide only on measured failure |

### 3. Document management

| Gap | Why | Ver | Library / native | Risks |
| --- | --- | --- | --- | --- |
| Persistent save (PDF + page images + metadata) | Core V1 promise "still there after restart"; today cache-only | V1 | `expo-file-system` new API (`File.copy`, `Paths.document`) + `expo-sqlite` 58.0.20 (Dec 2026) | File/DB consistency (§4) |
| Document list (name/date/pages, newest first), search by name, sort | PRD V1 | V1 | Own screens + SQLite queries; `FlatList` built into RN | None significant |
| In-app PDF viewer | PRD V1 "Open"; zero-dep option `File.preview()` (new FS API) opens system viewer; in-app needs dep | V1 | `react-native-pdf` 7.0.5 + `@config-plugins/react-native-pdf` 14.0.2 (both 2026) in dev build | Plugin/version pairing per SDK; preview() fallback if plugin misbehaves |
| Rename, delete with confirmation, share saved PDF | PRD V1; share exists only for just-scanned PDF | V1 | Own UI + existing `expo-sharing`; delete removes DB row + files in one transaction-like unit | Partial failure must not orphan or lose files silently |

### 4. Local storage and database reliability

| Gap | Why | Ver | Library / native | Risks |
| --- | --- | --- | --- | --- |
| Schema + migrations (`user_version`, additive only) | V2 upgrades must not lose documents; first schema is cheapest to get right | V1 | `expo-sqlite` (58.0.20) | Migration bugs are data-loss bugs; test upgrade path |
| Write-order + orphan cleanup (file first, then DB insert; sweep unreferenced files on start) | Crash mid-save must not leave phantom rows or lost files | V1 | Own `services/documents.ts` design on new FS API | Needs crash-case thinking + tests |
| Low-storage guard before save | PRD quality requirement | V1 | New FS API `Paths.availableDiskSpace` | Estimate per-page size conservatively |
| Cache hygiene (delete scanner cache copies after copying to documents) | Cache holds sensitive pages and can be cleared by OS mid-session | V1 | Own cleanup after successful copy | Copy must verify before deleting cache source |
| Backup/restore | Already in V2 plan (#8); needs manifest-first design from the start (schema version stored now) | V2 (design V1) | `react-native-zip-archive` 9.5.3 (Oct 2026) candidate | Restore must never wipe data before validation |

### 5. Offline AI and OCR

| Gap | Why | Ver | Library / native | Risks |
| --- | --- | --- | --- | --- |
| Text extraction (English + Hindi), copyable | PRD V1 AI feature | V1 | Candidates: `@react-native-ml-kit/text-recognition` 2.0.0 (Sep 2025, peer RN <1.0) or Expo-module `@infinitered/react-native-mlkit-text-recognition` 5.0.1 (Nov 2025); pick by SDK 58 dev-build test, isolate in `services/ocr.ts` | Unbundled ML Kit models download once via Play Services (not fully offline first run); Hindi model separate download |
| Suggested file name from OCR text | PRD V1 | V1 | Own heuristic over OCR text (first meaningful line, sanitised) | Bad names only — user-editable, low risk |
| Search inside documents | PRD V1; needs indexed text, not scanning files per query | V1 | SQLite FTS5 virtual table in `expo-sqlite` (bundled SQLite 3.50) | FTS5 availability must be confirmed on device; fallback `LIKE` query |
| OCR job queue (per page, cancellable, battery-aware) | 20 pages of OCR must not jank UI or overheat budget phones | V1 | Own queue in `services/ocr.ts`, run after save | Ordering/duplicates on retry |
| Searchable text layer inside PDF (English, then Hindi?) | V2 #7; in-app search (§5) does not make the PDF itself searchable | V2 | `pdf-lib` (dormant, stable) for English; Hindi shaping unreliable — see V2 table | Hindi layer may be descoped by decision |

### 6. Privacy and security

| Gap | Why | Ver | Library / native | Risks |
| --- | --- | --- | --- | --- |
| Verify no network surfaces (permissions audit at prebuild) | Privacy promise; currently no analytics/network deps installed | V1 | Prebuild manifest review; keep dependency list minimal | Scanner's Play Services module is on-device; document it |
| Exclude app data from Android cloud backup | ID/receipt scans must not silently leave the device via Auto Backup | V1 | Native config at prebuild (`allowBackup=false`/rules) via config plugin, CNG-generated `android/` never hand-edited | Must verify generated manifest |
| Screenshot/recents protection option | Sensitive IDs visible in screenshots/recents thumbnails | V1.5 | `expo-screen-capture` 58.0.6 (Oct 2026, official) | Users may want screenshots; make it a setting, default off |
| App lock (biometric/PIN), password PDFs | V2 #6/#5 | V2 | `expo-local-authentication` 58.0.3 + `expo-secure-store` 58.0.4 (+ `expo-crypto` 58.0.9 for PIN hash); password PDFs blocked (see V2) | Biometric misreport on Android ≤10 (known issue) — test |
| Secure deletion semantics documented | "Delete" should remove PDF + page images + OCR text | V1 | Own delete path (§3) | Flash storage caveat: cannot guarantee cryptographic erase; UI wording stays honest |

### 7. UI/UX and accessibility

| Gap | Why | Ver | Library / native | Risks |
| --- | --- | --- | --- | --- |
| List/empty/loading/error states, dialogs | Only one screen exists; PRD flows need list → scan → viewer | V1 | React Native Paper (installed) components per PRD folder plan | — |
| Dark mode | Theme is light-only while `userInterfaceStyle` is automatic | V1.5 | Paper `MD3DarkTheme` (already in installed lib) | Contrast checks needed |
| Accessibility: labels, focus order, ≥48dp targets, TalkBack pass, large-font layout | Store users include low-vision/motor-impaired users; Paper defaults help but screenreader text is unaudited | V1 basics, V1.5 audit | Built-in RN accessibility props; `expo-image` thumbnail caching | Fixed thumbnail heights must grow with font scale |
| Replace Expo template icon/splash assets | Ships third-party branding; icon is 799 KB template PNG | V1 (before release) | Own assets in `assets/` | Trivial; do before any public APK |
| UI language decision (English-only V1; Hindi UI?) | PRD targets Hindi OCR users; UI strings currently English-only | Decision at V1; Hindi UI V3 if approved | Own strings; no i18n lib needed initially | Scope creep if pulled into V1 |

### 8. Performance and memory

| Gap | Why | Ver | Library / native | Risks |
| --- | --- | --- | --- | --- |
| Downscaled thumbnails for list/editor | Full-res page images in `Image` risk jank/OOM on budget phones | V1 | Generate ~300px thumbs at save time via `expo-image-manipulator`; render with `expo-image` 58.0.19 (installed, caching) | Extra storage per page (small) |
| Avoid loading all pages/base64 at once; FlatList virtualisation | 20-page scans: memory ceiling | V1 | Own paging/list code; rebuild path streams page-by-page read in `services/pdf.ts` | `expo-print` HTML still holds all base64 at once — gated by 20-page test |
| Storage budget (PDF + originals + thumbs + OCR) | Page images kept for editing roughly double size; low-end devices ~32–64 GB | V1 policy | Show per-document size in list (PRD-adjacent, cheap); thumbs small | Policy decision: keep originals always (editor requirement) |
| Startup + first-scan latency | Scanner module download on first use (Play Services) confuses "offline" promise | V1 | Preflight availability message exists (`ScannerUnavailableError`); add first-run note | Cannot bundle ML Kit scanner offline |

### 9. Automated testing and QA

| Gap | Why | Ver | Library / native | Risks |
| --- | --- | --- | --- | --- |
| Unit tests: PDF HTML build, name suggestion, schema/migrations, delete-cleanup logic | No tests exist today (`tsc`/`lint`/`doctor` only) | V1 | `jest-expo` 58.0.18 (Dec 2026, official preset) + existing eslint/tsc | Native modules need mocks; keep tests on pure/services layer |
| Device test matrix + upgrade test | PRD requires real-phone tests; V1→V2 upgrade must not lose documents | V1, repeat V2 | Manual checklist in README (exists for M1); ADB-driven log capture | Tester time is the only cost; no paid device farms |
| CI on push (tsc, lint, tests) | Catches breakage before release builds | V1.5 | GitHub Actions (repo currently private — minutes may meter; keep workflow tiny) | Private-repo minutes; decide when repo visibility decided |

### 10. Android compatibility and APK distribution

| Gap | Why | Ver | Library / native | Risks |
| --- | --- | --- | --- | --- |
| `eas.json` + build profiles, `versionCode` policy | No release process exists; `app.json` has no versionCode (defaults 1) | V1 release | EAS Build (free tier limits apply) or local `expo run:android` release build | Signing-key custody decision (EAS-held vs local `*.jks`); keys never in Git (`*.jks/*.p12/*.pem` already git-ignored) |
| Device matrix: minSdk 24+, no-Play-Services devices, large screens/foldables, Android 16KB page-size devices | SDK 58 target/compile 36/37; native libs must align 16 KB | V1 | Template defaults; verify at first prebuild/build log | ML Kit scanner 16 KB issue was reported upstream — check build on 16 KB emulator/device |
| Developer verification + repo visibility decision | Public GitHub APKs from 2027 face unverified-installer friction (see V2 release notes) | V1 release decision | Android Developer Console / limited-distribution account (developer’s own sign-in) | Public repo decision is the user’s; downloads from a private repo are not public |
| iOS | PRD: Android first, iOS may follow | V3 | Same code; VisionKit path already coded via `expo-camera` | Mac/Xcode + Apple account cost — violates "free" unless user decides otherwise |

### Roadmap (approved order)

1. **V1-A:** Phone-test Milestone 1 as-is (2-page scan, scanner
   controls inventory, share, cancel, 15–20 page scan). Fixes
   from this test can change items marked "gate" above.
2. **V1-B:** Storage + SQLite + document list/search-by-name
   (§4 design rules included).
3. **V1-C:** Viewer, rename, delete-with-confirmation, share
   saved (evaluate `File.preview()` vs `react-native-pdf`).
4. **V1-D:** Page editor (add/retake/delete/reorder/rotate/crop),
   PDF quality + Letter page size, gallery import (picker).
5. **V1-E:** OCR extract/copy + suggested name + FTS search
   inside documents (§5).
6. **V1-F:** Errors/low-storage, dark-mode decision, a11y
   basics, real icon/splash, unit tests for services/schema.
7. **V1 release:** `eas.json`, versionCode, signing custody,
   signed APK, GitHub Release — after explicit decisions on
   repo visibility and developer verification.
8. **V1.5:** grayscale filter, fallback capture for
   no-Play-Services devices, screenshot-protection setting,
   CI, fit-to-image/landscape rebuild via `pdf-lib` if needed,
   backup-exclusion verification.
9. **V2:** as previously planned — merge/split/import,
   compress, folders/favorites, backup, signatures, app lock,
   English searchable layer (+ Hindi only if proven),
   password PDFs only if a free library verifies.
10. **V3:** iOS (needs paid Apple account — decision), tags/
    batch actions, user-picked automatic export folder,
    Hindi UI, home-screen shortcuts.

## V1-A device test results

Tested by the developer on their Android phone using the
`v1.0.0-test.1` draft-release APK (release-variant build,
debug-signed test certificate; SHA-256
`E0E83ACE33281117C2CDE3EBED455AF23E5F5E69E88B40EFB1F4F325B15DC152`).
No USB/ADB was used; results are the tester's on-device reports.
Phone model/Android version: not yet recorded.

| Test | Result | Notes |
| --- | --- | --- |
| 1. App launch | PASS | Opens to Just Scan home screen |
| 1. Scanner availability/opening | PASS | System scanner opens on the test device (Play Services present) |
| 1. Cancel handling | PASS | Backing out of the scanner returns to the app with no error |
| 2. Single-page scan | PASS | One readable page captured |
| 2. Page thumbnail | PASS | "Page 1" thumbnail shown in app |
| 2. Scanner PDF generated | PASS | Hint showed "PDF ready from scanner" (scanner `pdfUri` present) |
| 2. Share sheet with PDF | PASS | Android share menu opened with a PDF attachment |
| 2. Cancel share | PASS | Share cancelled cleanly, nothing sent |
| 3. Multi-page scan (3 pages A/B/C) | PASS | Tester confirmed it worked with pages in order |
| 3. Scanner controls inventory | PASS | Tester reported present/working on this device: auto-capture **and** manual shutter, gallery/photo import, flash/torch, filter choices, post-capture crop/retake-class controls (item 5 reported done). Page counter shown (tester correction to initial "no" answer); no page-limit message seen |
| 4. PDF page order (A/B/C) | PASS | Tester reported pages in order inside the shared PDF |
| 4. PDF readability at zoom | PASS | Tester reported text readable when zoomed |
| 4. Blank/duplicated/rotated pages | PASS | Tester reported none. Edge-cutoff was answered only within a lumped "all done" reply; treated as no cutoff reported |
| 5. 20-page scan | PENDING | Tester has not yet reported this test (superseded by full-V1 build instruction, 27 Dec 2026). Memory numbers cannot be read without USB/ADB; pass condition here is completing 20 pages with no crash/freeze |

## V1 implementation status (27 Dec 2026)

Implemented in code (commit `8fd24cc`), verified by
`tsc`/`expo lint`/`expo-doctor` (20/20)/Jest (7/7) and a
successful Android debug build including all new native
libraries. **Not yet device-tested** — needs the next test APK
on the phone: saving/list/search, viewer, rename/delete,
page editor, quality/page-size, gallery import, OCR
(English + Devanagari via `@react-native-ml-kit/text-recognition`
2.0.0, chosen as the only Devanagari-capable candidate;
SDK 58 build compiles, runtime on New Architecture unverified),
suggested names, search-inside-documents (SQLite FTS5),
dark mode, new icons.

Notes: `expo-doctor` excludes the OCR library from its
New-Architecture directory check (known dormant upstream);
grayscale filter and no-Play-Services fallback camera remain
V1.5 per the gap analysis; `fit` page size derives from the
first page (single-size `expo-print` limitation).

## Advanced features status (28 Dec 2026, commit `d30eb51`)

Implemented in code, verified by tsc/lint/doctor/Jest (16 tests)
and the test.5 release build; **on-device verification pending**
for each item below (especially doko encryption and OCR runtime):

- No artificial page limit: gallery selection is unlimited and
  documents over 15 pages rebuild via pdf-lib page-by-page
  instead of the base64 HTML print path (memory-safe).
- Per-page filters (None/Grayscale/B&W via pure-JS jpeg-js
  pixel transform) and manual crop (0/5/10/15% per edge).
- Import existing PDFs, merge documents, split into pages,
  compress scanned documents, duplicate document.
- Text annotation + diagonal watermark (pdf-lib, Latin script;
  Hindi stays searchable in-app only), rotate-all-pages,
  print, read-extracted-text with copy-to-clipboard.
- Signature stamp (draw pad → PNG → pdf-lib placement;
  picture-of-signature, not cryptographic).
- Password protection via native PoDoFo editor
  (`@doko/react-native-pdf-editor`, AES-256) with in-app unlock
  prompt — **builds and links; runtime unverified**.
- Folders + favorites (schema v2), soft-delete Trash with
  restore/permanent-delete (schema v3), batch multi-select
  (share ZIP, merge, favorite, trash).
- App lock: PIN (salted SHA-256 in SecureStore) + fingerprint,
  relocks on background; backup reminder after 30 days.
- Backup/restore ZIP (manifest-validated, safety copy kept,
  DB closed during swap).
- App icon: user-provided design (white premium, transparent
  adaptive foreground); Reanimated motion polish (transform/
  opacity only, reduce-motion aware). Full UI-kit migration
  to HeroUI was built then abandoned per developer decision —
  production UI remains React Native Paper.
- Auto in-app update check (GitHub Releases, 6-hour throttle,
  silent on failure; needs a published + publicly reachable
  release to ever trigger on phones).
- In-app update download/install (test.9): APK downloads inside
  the app with progress/cancel, then opens the Android installer
  (first use may require allowing installs from Just Scan).
- UI rework (test.14, developer-approved after screenshot
  preview): production UI migrated from React Native Paper to
  React Native Reusables (shadcn-style components via CLI,
  NativeWind 4 + Tailwind 3, @rn-primitives) with the existing
  Ink & Paper palette as CSS-variable tokens in src/global.css
  (light/dark follow the system scheme). Screens render through
  src/components/ui-app.tsx (Paper-shaped adapter over the
  Reusables primitives); all features/logic unchanged. The
  earlier HeroUI Native migration (branch ui-heroui) remains
  abandoned/unmerged.
- Install-permission fix (test.13): the manifest lacked
  `REQUEST_INSTALL_PACKAGES`, so Android silently blocked the
  installer intent and tapping Install did nothing. Declared via
  config plugin `plugins/withInstallPackagesPermission.js`; on
  installer failure the app now opens Android's per-source
  "install unknown apps" settings for Just Scan and keeps the
  downloaded APK so Install can be retried immediately.
- Update check reliability (test.12): automatic check throttle
  reduced 6h → 1h and only starts after a successful response
  (failed checks retry next launch — previously a failed check
  silently suppressed the banner for 6 hours); Settings →
  About → "Check for updates" forces an immediate check
  (bypasses throttle/dismissal) and reports latest/unavailable
  via snackbar; home re-checks on focus so a found update shows
  its banner right after returning from Settings.
- Nav-bar overlap fix (test.9): whole app now sits above the
  gesture/navigation bar via a root-level bottom inset (with a
  48dp Android fallback when the device reports 0) and explicit
  SafeAreaProvider initial metrics; per-screen inset additions
  removed to avoid double gaps.
- Dark-theme readability fix (test.9): reactive useColorScheme,
  LockScreen/settings/batch-bar/signature now use theme colours
  instead of hardcoded light colours; dark secondary text and
  outlines brightened.
- Test.10 hardening (emulator screenshot-verified): Android
  bottom strip is now max(reported inset, 56dp) with a
  theme-coloured native navigation bar (config plugin
  `plugins/withNavigationBarTheme.js`); navigation header themed
  (was white in dark mode); Settings/Signature screen roots got
  explicit theme backgrounds (react-native-screens paints a
  white container otherwise — Settings was white-on-white in
  dark mode). Verified visually: home light/dark (FAB + header),
  viewer bottom bar, settings light/dark. LockScreen verified by
  code/theme tokens only, not screenshot.
