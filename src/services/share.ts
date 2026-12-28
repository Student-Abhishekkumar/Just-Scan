import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

/** The only place that opens the system share sheet. */

async function ensureAvailable(): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
}

export async function sharePdf(pdfUri: string, dialogTitle = 'Share PDF'): Promise<void> {
  await ensureAvailable();
  await Sharing.shareAsync(pdfUri, {
    mimeType: 'application/pdf',
    UTI: '.pdf',
    dialogTitle,
  });
}

/** Sends a PDF to a printer via the system print flow. */
export async function printPdf(pdfUri: string): Promise<void> {
  await Print.printAsync({ uri: pdfUri });
}

/** Shares a single JPEG page image (viewer "Export page"). */
export async function shareImage(imageUri: string, dialogTitle = 'Share image'): Promise<void> {
  await ensureAvailable();
  await Sharing.shareAsync(imageUri, {
    mimeType: 'image/jpeg',
    UTI: '.jpg',
    dialogTitle,
  });
}
