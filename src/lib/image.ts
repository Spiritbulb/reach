import * as ImageManipulator from 'expo-image-manipulator';

const MAX_WIDTH = 1600;

/**
 * Shrinks a camera or library photo before upload: phone photos are 4000px+ and several MB, which is
 * slow on mobile data and wasted on a product card. Output is JPEG at 80%, never wider than 1600px
 * (smaller photos are left at their size). Falls back to the original if resizing fails.
 */
export async function prepareProductPhoto(uri: string): Promise<{ uri: string; mimeType: string }> {
  try {
    const context = ImageManipulator.ImageManipulator.manipulate(uri);
    const original = await context.renderAsync();
    if (original.width > MAX_WIDTH) context.resize({ width: MAX_WIDTH });
    const rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.8 });
    return { uri: saved.uri, mimeType: 'image/jpeg' };
  } catch {
    return { uri, mimeType: 'image/jpeg' };
  }
}
