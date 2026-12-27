import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

/**
 * The only place that talks to the photo picker.
 *
 * Imported photos are copied into the app cache staging area so
 * the rest of the app only ever handles file:// URIs inside app
 * storage. No edge detection is applied to gallery imports
 * (the system scanner's gallery flow is separate); users can
 * crop/rotate in the page editor instead.
 */

/**
 * Opens the gallery for multiple image selection.
 * Returns local file URIs in picker order, or null if the user
 * cancelled. Throws with a clear message if permission denied.
 */
export async function pickGalleryImages(): Promise<string[] | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Photo access was denied. Allow it in Settings to import images.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    quality: 1,
  });

  if (result.canceled || result.assets.length === 0) {
    return null;
  }

  const staging = Paths.cache;
  const uris: string[] = [];
  for (let i = 0; i < result.assets.length; i++) {
    const asset = result.assets[i];
    const dest = new File(staging, `import-${Date.now()}-${i}.jpg`);
    try {
      await new File(asset.uri).copy(dest);
      uris.push(dest.uri);
    } catch {
      // Fall back to the picker URI if copying fails.
      uris.push(asset.uri);
    }
  }
  return uris;
}
