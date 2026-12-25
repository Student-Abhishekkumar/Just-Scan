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
