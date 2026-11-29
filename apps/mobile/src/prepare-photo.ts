import { REVIEW_PHOTO_MAX_BYTES, REVIEW_PHOTO_MAX_EDGE } from "@trazim/shared";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/**
 * Fits a picked photo inside 1600px and re-encodes it as JPEG under 5 MB.
 * HEIC from the camera roll is decoded by the image loader, then saved as JPEG,
 * which works in Expo Go (no extra native module).
 */
export async function prepareReviewPhoto(asset: {
  uri: string;
}): Promise<{ blob: Blob; width: number; height: number } | null> {
  try {
    const context = ImageManipulator.manipulate(asset.uri, {
      maxWidth: REVIEW_PHOTO_MAX_EDGE,
      maxHeight: REVIEW_PHOTO_MAX_EDGE,
    });
    const image = await context.renderAsync();
    let compress = 0.85;
    let saved = await image.saveAsync({
      compress,
      format: SaveFormat.JPEG,
    });
    let blob = await (await fetch(saved.uri)).blob();
    while (blob.size > REVIEW_PHOTO_MAX_BYTES && compress > 0.45) {
      compress = Math.round((compress - 0.15) * 100) / 100;
      saved = await image.saveAsync({ compress, format: SaveFormat.JPEG });
      blob = await (await fetch(saved.uri)).blob();
    }
    if (!blob.size || blob.size > REVIEW_PHOTO_MAX_BYTES) return null;
    return { blob, width: saved.width, height: saved.height };
  } catch {
    return null;
  }
}
