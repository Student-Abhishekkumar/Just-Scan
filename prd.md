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
