import TextRecognition, { TextRecognitionScript } from '@react-native-ml-kit/text-recognition';

/**
 * The only place that talks to ML Kit text recognition.
 *
 * Chosen library: @react-native-ml-kit/text-recognition 2.0.0 —
 * the only candidate with Devanagari support (the Infinite Red
 * module hardcodes the Latin recognizer). Runs both scripts per
 * page and merges results; failures are per-script/per-page so
 * OCR can never block saving a document.
 *
 * Caveat: ML Kit script models are unbundled and download via
 * Google Play Services on first use per script.
 */
export interface OcrPageResult {
  latinText: string;
  devanagariText: string;
  combinedText: string;
}

export async function recognizePage(imageUri: string): Promise<OcrPageResult> {
  const [latin, devanagari] = await Promise.allSettled([
    TextRecognition.recognize(imageUri, TextRecognitionScript.LATIN),
    TextRecognition.recognize(imageUri, TextRecognitionScript.DEVANAGARI),
  ]);

  const latinText = latin.status === 'fulfilled' ? latin.value.text : '';
  const devanagariText = devanagari.status === 'fulfilled' ? devanagari.value.text : '';
  const combinedText = [latinText, devanagariText].filter(Boolean).join('\n');

  return { latinText, devanagariText, combinedText };
}
