/** Deterministic PRNG (mulberry32) so every "Reset demo data" produces the same demo. */
export interface Rng {
  next: () => number
  int: (min: number, max: number) => number
  float: (min: number, max: number) => number
  chance: (p: number) => boolean
  pick: <T>(arr: readonly T[]) => T
  weighted: <T>(entries: readonly (readonly [T, number])[]) => T
  shuffle: <T>(arr: readonly T[]) => T[]
  uuid: () => string
  digits: (n: number) => string
}

export function createRng(seed: number): Rng {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const int = (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min
  const pick = <T>(arr: readonly T[]): T => {
    if (arr.length === 0) throw new Error('pick() from empty array')
    return arr[Math.floor(next() * arr.length)] as T
  }
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(next() * 16).toString(16)).join('')
  return {
    next,
    int,
    float: (min, max) => next() * (max - min) + min,
    chance: p => next() < p,
    pick,
    weighted: (entries) => {
      const total = entries.reduce((s, [, w]) => s + w, 0)
      let r = next() * total
      for (const [v, w] of entries) {
        r -= w
        if (r <= 0) return v
      }
      return entries[entries.length - 1]![0]
    },
    shuffle: (arr) => {
      const r = [...arr]
      for (let i = r.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[r[i], r[j]] = [r[j]!, r[i]!]
      }
      return r
    },
    uuid: () => `${hex(8)}-${hex(4)}-4${hex(3)}-${(8 + Math.floor(next() * 4)).toString(16)}${hex(3)}-${hex(12)}`,
    digits: n => Array.from({ length: n }, () => Math.floor(next() * 10)).join(''),
  }
}
