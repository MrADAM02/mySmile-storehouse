import { idbKey, imageStore } from '~/mocks/image-store'

/** Object URLs per stored image key: [version url, object url]. */
const objectUrls = new Map<string, [string, Promise<string | null>]>()

export const mediaService = {
  /**
   * Turns an image URL from a DTO into something an <img> can show. The real API returns plain
   * https URLs (returned unchanged); the mock's `idb:` URLs are read from IndexedDB once and cached.
   */
  resolve(url: string | null | undefined): Promise<string | null> {
    if (!url) return Promise.resolve(null)
    const key = idbKey(url)
    if (!key) return Promise.resolve(url)
    const cached = objectUrls.get(key)
    if (cached?.[0] === url) return cached[1]
    // A new version replaces the old object URL.
    cached?.[1].then(u => u && URL.revokeObjectURL(u))
    const p = imageStore.get(key).then(b => (b ? URL.createObjectURL(b) : null)).catch(() => null)
    objectUrls.set(key, [url, p])
    return p
  },

  /** Forget every cached object URL (after a demo reset). */
  reset(): void {
    for (const [, p] of objectUrls.values()) p.then(u => u && URL.revokeObjectURL(u))
    objectUrls.clear()
  },
}
