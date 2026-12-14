/**
 * A version 8 UUID from four FNV-1a passes over the seed: unique enough among a document's ids,
 * and the same for the same seed in the browser and in the mirror module.
 */
export function derivedId(seed: string): string {
  const words = [0x811c9dc5, 0x050c5d1f, 0x2b5a4f7e, 0x6f1d3c29].map((basis) => {
    let h = basis
    for (let i = 0; i < seed.length; i++) {
      h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193) >>> 0
    }
    return h.toString(16).padStart(8, '0')
  })
  const hex = words.join('')
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-`
    + `${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

/**
 * A seed for each child of `parent`: its id and occurrence, so a repeat is named apart and a child
 * with an id added above leaves the others alone. One with no id is counted among those with none,
 * so adding one of those above renames the ones below it.
 */
export function childScopes(parent: string, children: Array<{ id?: unknown }>): string[] {
  const seen = new Map<string, number>()
  return children.map((child) => {
    const id = typeof child.id === 'string' ? child.id : ''
    const occurrence = seen.get(id) ?? 0
    seen.set(id, occurrence + 1)
    return `${parent}\u0000${id}\u0000${occurrence}`
  })
}
