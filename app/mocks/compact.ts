/**
 * Compact, lossless JSON encoding for the persisted mock DB (localStorage is ~5 MB).
 *  - arrays of objects are stored column-wise: { $c: [keys], $r: [[values]] }
 *  - UUIDs are interned into a lookup table and referenced as "~<base36 index>"
 * Strings that genuinely start with "~" are escaped as "~~…".
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// '!' is not a base36 digit, so it can never collide with an interned id reference.
const UNDEF = '~!'

type Json = null | boolean | number | string | Json[] | { [k: string]: Json }

interface Table { $c: string[], $r: Json[][] }

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isTable(v: unknown): v is Table {
  return isPlainObject(v) && Array.isArray(v.$c) && Array.isArray(v.$r)
}

export function pack(data: unknown): string {
  const ids: string[] = []
  const index = new Map<string, number>()

  const enc = (v: unknown): Json => {
    if (v === undefined) return UNDEF
    if (typeof v === 'string') {
      if (UUID_RE.test(v)) {
        let i = index.get(v)
        if (i === undefined) {
          i = ids.length
          ids.push(v)
          index.set(v, i)
        }
        return `~${i.toString(36)}`
      }
      return v.startsWith('~') ? `~${v}` : v
    }
    if (Array.isArray(v)) {
      if (v.length > 0 && v.every(isPlainObject)) {
        const cols = [...new Set(v.flatMap(o => Object.keys(o)))]
        return { $c: cols, $r: v.map(o => cols.map(c => enc((o as Record<string, unknown>)[c]))) }
      }
      return v.map(enc)
    }
    if (isPlainObject(v)) {
      const out: Record<string, Json> = {}
      for (const [k, x] of Object.entries(v)) out[k] = enc(x)
      return out
    }
    return v as Json
  }

  return JSON.stringify({ $v: 1, ids, d: enc(data) })
}

export function unpack(text: string): unknown {
  const parsed = JSON.parse(text) as { $v?: number, ids?: string[], d?: Json }
  // Plain JSON (e.g. written by an older build) passes through untouched.
  if (parsed.$v !== 1 || !Array.isArray(parsed.ids)) return parsed
  const ids = parsed.ids

  const dec = (v: Json): unknown => {
    if (typeof v === 'string') {
      if (v === UNDEF) return undefined
      if (v.startsWith('~~')) return v.slice(1)
      if (v.startsWith('~')) return ids[Number.parseInt(v.slice(1), 36)]
      return v
    }
    if (Array.isArray(v)) return v.map(dec)
    if (isTable(v)) {
      return v.$r.map((row) => {
        const o: Record<string, unknown> = {}
        v.$c.forEach((c, i) => {
          const x = dec(row[i] ?? null)
          if (x !== undefined) o[c] = x
        })
        return o
      })
    }
    if (isPlainObject(v)) {
      const o: Record<string, unknown> = {}
      for (const [k, x] of Object.entries(v)) {
        const d = dec(x as Json)
        if (d !== undefined) o[k] = d
      }
      return o
    }
    return v
  }

  return dec(parsed.d ?? null)
}
