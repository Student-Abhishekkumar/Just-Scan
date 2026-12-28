<div align="center">

<img src="assets/images/icon.png" alt="Just Scan icon" width="128">

# Just Scan

**Scan paper documents. Save clean PDFs. Share in seconds.**

An offline-first Android scanner that turns paper into searchable PDFs —
no account, no ads, no cloud. Your documents never leave your phone
unless *you* share them.

[![Latest release](https://img.shields.io/github/v/release/Student-Abhishekkumar/Just-Scan?label=latest%20release&color=0C5B45)](https://github.com/Student-Abhishekkumar/Just-Scan/releases/latest)
[![Android](https://img.shields.io/badge/Android-8.0%2B-green)](https://developer.android.com)
[![Expo SDK](https://img.shields.io/badge/Expo%20SDK-58-4630EB)](https://expo.dev)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[Download APK](https://github.com/Student-Abhishekkumar/Just-Scan/releases/latest/download/just-scan-v1-test6.apk) ·
[Features](#features) ·
[Screenshots](#screenshots) ·
[Install](#install-in-30-seconds) ·
[Build from source](#build-from-source)

</div>

---

## Why Just Scan?

Most scanner apps want your account, your cloud storage, or your money
for basic features. Just Scan takes the opposite route: everything —
scanning, OCR, PDF building, search, backup — runs **on your phone**,
for free, forever. Scan a receipt, an ID, a form or your class notes
and have a clean PDF ready to share in under a minute.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/shots/home.png" width="240" alt="Home with backup reminder and filter chips"><br><sub><b>Home</b> — search, folders, favorites</sub></td>
    <td align="center"><img src="docs/shots/list.png" width="240" alt="Document list"><br><sub><b>Library</b> — thumbnails, dates, page counts</sub></td>
    <td align="center"><img src="docs/shots/viewer.png" width="240" alt="PDF viewer"><br><sub><b>Viewer</b> — zoomable pages, page pill</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/shots/viewer-menu.png" width="240" alt="Viewer actions menu"><br><sub><b>Actions</b> — merge, split, sign, protect…</sub></td>
    <td align="center"><img src="docs/shots/edit.png" width="240" alt="Edit pages"><br><sub><b>Page editor</b> — reorder, rotate, crop, filter</sub></td>
    <td align="center"><img src="docs/shots/settings.png" width="240" alt="Settings"><br><sub><b>Settings</b> — app lock, backup, trash</sub></td>
  </tr>
</table>

## Features

### Scan & capture
- ML Kit system scanner — auto-capture, manual shutter, flash, filters,
  crop/retake and gallery import built into the scanner screen
- **No artificial page limit** — scan 1 page or 100; large documents
  rebuild with a memory-safe path
- Import photos from the gallery or existing PDFs

### Edit & PDF tools
- Page editor: reorder, rotate, retake, delete (with undo), add pages
- Per-page **crop** (0–15% trim) and **filters** (grayscale, black & white)
- PDF quality (Small / Medium / Original) and page size (A4 / Letter / Fit)
- **Merge, split, compress, duplicate**, rotate-all-pages, print
- **Signatures** (draw once, stamp on any page), text annotation, watermark
- **Searchable PDFs** — invisible English text layer from on-device OCR
- **Password protection** (AES-256) with in-app unlock

### Find & organize
- Persistent library (SQLite) — documents survive restarts
- Search by name **and by text inside documents** (full-text search)
- Folders, favorites, sorting, batch multi-select
  (share ZIP / merge / favorite / trash in one go)
- Trash with restore — deletes are recoverable

### Privacy & security
- 100% on-device: no account, no backend, no ads, no tracking
- App lock with PIN (salted hash in SecureStore) + fingerprint unlock
- Delete removes the PDF, page images and OCR text together

### Backup & updates
- One-ZIP backup/restore (database + all files, manifest-validated,
  safety copy kept before every restore)
- Automatic update checks against GitHub Releases — a dismissible
  banner appears when a newer published release exists

### Offline AI
- OCR in **English and Hindi (Devanagari)** via ML Kit, on-device
- Suggested file names from recognized text
- Search inside documents from the words on the pages

## Install (in 30 seconds)

1. Download the APK from the [latest release](https://github.com/Student-Abhishekkumar/Just-Scan/releases/latest).
2. Open it on your phone. Android will ask to allow installs from your
   browser — allow it, then tap **Install**.
3. Open **Just Scan** → **Scan document** → point at a page → done.
   Review the pages, name it, tap **Save PDF** — it's in your library
   forever (until you delete it).

> Requires Android 8.0+ with Google Play Services (the ML Kit scanner
> downloads its module on first use — first scan needs internet,
> afterwards everything works offline).

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Expo SDK 58 (React Native 0.88, TypeScript) |
| Navigation | Expo Router |
| UI | React Native Paper (Ink & Paper design system, light + dark) |
| Scanning | `expo-camera` system scanner (ML Kit / VisionKit) |
| OCR | ML Kit text recognition (Latin + Devanagari), on-device |
| PDF | Scanner PDF + `expo-print` rebuilds, `pdf-lib` editing, `react-native-pdf` viewer |
| Storage | `expo-file-system` (new API) + `expo-sqlite` (FTS5 search) |
| Security | `expo-secure-store`, `expo-local-authentication`, native AES-256 |
| Updates | GitHub Releases check in-app |

Screens never call native libraries directly — everything goes through
`src/services/`, so any library can be swapped in one place.

## Build from source

```powershell
git clone https://github.com/Student-Abhishekkumar/Just-Scan.git
cd Just-Scan
npm install
npx expo run:android --device   # needs a phone/emulator with USB debugging
```

Verify without a device:

```powershell
npx tsc --noEmit
npx expo lint
npx expo-doctor
npm test
```

## Roadmap

- [x] Scan → searchable PDF → share, fully offline
- [x] Persistent library, page editor, folders, favorites, trash
- [x] Import / merge / split / compress / sign / protect / backup
- [ ] Device-tested hardening of every flow (ongoing, test builds)
- [ ] Hindi text layer inside PDFs (needs shaping-aware engine)
- [ ] iOS version
- [ ] Production signing key + Play Console / developer verification

## Privacy

Just Scan has **no accounts, no analytics, no ads and no network
calls** except the optional update check against GitHub Releases and
the one-time ML Kit module download by Google Play Services. Documents,
page images and OCR text stay in the app's private storage. Uninstalling
the app deletes them — export a backup first if you need them elsewhere.

## License

MIT — see [LICENSE](LICENSE). Contributions and issues welcome.
