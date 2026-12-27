# Just Scan

Scan paper documents with the phone camera, save them as PDFs on the
device, and share them. No account, no ads, no backend — documents
never leave the phone except through your own share action.
See `prd.md` (source of truth).

## Features (V1)

- Scan 1–many pages (ML Kit system scanner: auto-capture, manual
  shutter, flash, filters, crop/retake, gallery import in-scanner)
- Review pages before saving: reorder, rotate, retake, delete (undo),
  add more scans or import photos from the gallery
- PDF quality (Small/Medium/Original) and page size (A4/Letter/Fit)
- Save to the document list (SQLite + app-private files; survives
  restarts), search by name and by text inside documents, sort
- Open in the built-in PDF viewer, rename, delete (with confirmation),
  share the PDF, export the current page as an image
- On-device OCR (English + Hindi/Devanagari) with suggested file
  names and full-text search inside documents
- Light/dark theme following the system setting

Scanner PDF (produced by ML Kit) is used for unedited scans at
Original/A4; edits or other settings rebuild the PDF from page images.

## Run on a real Android phone

The scanner, OCR and PDF viewer are native code — Expo Go cannot run
this app. Build and install a development build:

```powershell
cd D:\JustScan
npm install
npx expo run:android --device
```

Prerequisites: Android phone with USB debugging, Google Play Services
(the ML Kit scanner + OCR models download on first use — first scan
needs internet, afterwards it works offline).

## Verify (no device needed)

```powershell
npx tsc --noEmit
npx expo lint
npx expo-doctor
npm test
```

## Rules

- No backend, login, ads or analytics. Documents stay on the device.
- Never commit signing keys/passwords (`.gitignore` covers
  `*.jks`, `*.p12`, `*.pem`, …).
- Screens never call native libraries directly — go through
  `src/services/` (viewer exception: `src/components/document/PdfViewer.tsx`).
