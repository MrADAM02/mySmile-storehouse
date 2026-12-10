/** Longest accepted upload before resizing (phone camera photos are 2–8 MB). */
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024

/** Stored thumbnails are square: enough for the item page on 3× screens, ~20–40 KB each. */
export const THUMB_SIZE = 400

/**
 * Centre-crops an image to a square and re-encodes it small (WebP, JPEG where WebP encoding
 * is unsupported). Runs in the browser before upload, so the API only ever stores thumbnails.
 * Throws `errors.imageInvalid` / `errors.imageTooLarge` (i18n keys).
 */
export async function toSquareThumbnail(file: Blob, size = THUMB_SIZE): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('errors.imageInvalid')
  if (file.size > MAX_IMAGE_BYTES) throw new Error('errors.imageTooLarge')

  let bitmap: ImageBitmap
  try {
    // 'from-image' honours EXIF rotation, so portrait phone photos stay upright.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  }
  catch {
    throw new Error('errors.imageInvalid')
  }
  const side = Math.min(bitmap.width, bitmap.height)
  const target = Math.min(size, side)
  const canvas = document.createElement('canvas')
  canvas.width = target
  canvas.height = target
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff' // transparent PNGs get a white background, like a product shot
  ctx.fillRect(0, 0, target, target)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, target, target)
  bitmap.close()

  const encode = (type: string, quality: number) => new Promise<Blob | null>(r => canvas.toBlob(r, type, quality))
  const webp = await encode('image/webp', 0.82)
  if (webp?.type === 'image/webp') return webp
  const jpeg = await encode('image/jpeg', 0.85)
  if (!jpeg) throw new Error('errors.imageInvalid')
  return jpeg
}
