import * as Sharing from 'expo-sharing';

/** The only place that opens the system share sheet. */
export async function sharePdf(pdfUri: string, dialogTitle = 'Share PDF'): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(pdfUri, {
    mimeType: 'application/pdf',
    UTI: '.pdf',
    dialogTitle,
  });
}
