# Just Scan

Scan paper documents with the phone camera and save them as PDFs.
Files stay on the device. Android first. See `prd.md` (source of truth).

## Status: Milestone 1 — scan, create PDF, share

Done in code:

- `src/services/scanner.ts` — system document scanner wrapper (`expo-camera`);
  checks `isDocumentScannerAvailable` first so "unavailable" (error) and
  "user cancelled" (silent) stay separate; `requestPdf: true`
- `src/services/pdf.ts` — scanner's own PDF for unedited scans, else page
  images → one A4 PDF (`expo-print`, reads via new `expo-file-system` API)
- `src/services/share.ts` — system share sheet (`expo-sharing`)
- `src/app/index.tsx` — Scan → thumbnails → Create PDF & share

Not yet: saving/SQLite, document list, viewer, rename/delete,
page editor, OCR (Milestones 2–7 in `prd.md`).

Packages were installed with `npx expo install` against Expo SDK 58
(latest stable at build time; SDK 59 was still beta). Do not upgrade
the SDK mid-version-1 without re-checking every native library.

## Run on a real Android phone (required — Expo Go cannot scan)

The scanner is native code, so this needs a development build,
not Expo Go.

```powershell
cd "D:\Just Scan"
npm install        # only needed on a fresh clone
npx expo run:android --device
```

Prerequisites: Android phone with USB debugging (or installed
Expo dev client), Google Play Services on the phone (the ML Kit
scanner needs it and downloads its module on first use — so the
first scan needs internet, later scans work offline).

Alternative without a local Android SDK: `npx eas-cli@latest build
--profile development --platform android` (needs an Expo account;
no `eas.json` exists yet — run `eas build:configure` first).

## Test Milestone 1

1. App opens with a **Scan document** button.
2. Tap it: the system scanner opens (ML Kit on Android).
   Scan 2 pages of a document, confirm.
   (Note what the scanner screen offers: auto-capture, manual
   crop, filters, retake — this decides Milestone 5 scope.)
3. Thumbnails appear, in order, labelled Page 1, Page 2.
4. Tap **Create PDF & share**: the share sheet opens.
   Send the PDF to yourself (email/WhatsApp/drive) and open it:
   2 pages, correct order, readable.
5. Scan again and cancel inside the scanner: back on the home
   screen, no error shown.
6. Report back: phone model, Android version, and any step that
   failed (exact message). Then Milestone 2 starts.

## Verify (no device needed)

```powershell
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## Rules

- No backend, login, ads or analytics. Documents never leave the phone
  except through the user's own share action.
- Never commit signing keys/passwords (`.gitignore` already covers
  `*.jks`, `*.p12`, `*.pem`, …). Signing is handled by EAS, not code.
- Screens never call native libraries directly — go through
  `src/services/`.
