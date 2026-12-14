import type { Block } from '@ttab/elephant-api/newsdoc'

// Any client can write staging, and a throw here stops reflect for the whole document
export function parseCarriedLinks(carried: string): Block[] {
  if (!carried) {
    return []
  }

  try {
    const links: unknown = JSON.parse(carried)
    return Array.isArray(links)
      ? links.map(withoutTypeName).filter(isLink).filter((link) => !isBlank(link))
      : []
  } catch {
    return []
  }
}

const linkLists = new Set(['links', 'content', 'meta'])

// The mirror's createBlock keeps a key that the kit's create() drops
const linkStrings = new Set([
  'id', 'uuid', 'uri', 'url', 'type', 'title', 'rel', 'role', 'name', 'value', 'contenttype',
  'sensitivity'
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// A carried $typeName would make create() keep the link as it is, without its defaults.
// A data map is left alone, since $typeName is a valid key there.
function withoutTypeName(entry: unknown): unknown {
  if (!isRecord(entry)) {
    return entry
  }
  return Object.fromEntries(Object.entries(entry)
    .filter(([key]) => key !== '$typeName')
    .map(([key, value]) => [
      key,
      linkLists.has(key) && Array.isArray(value) ? value.map(withoutTypeName) : value
    ]))
}

// A blank nested block is kept: protobuf writes one as all defaults, and it round-trips
function isBlank(link: Block): boolean {
  return Object.values(link).every(isEmpty)
}

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || value === ''
    || (Array.isArray(value) && value.length === 0)
    || (isRecord(value) && Object.keys(value).length === 0)
}

// A wrongly typed field anywhere in a link throws later, in createBlock or blockToJson
function isLink(entry: unknown): entry is Block {
  return isRecord(entry) && Object.entries(entry).every(([key, value]) => {
    if (value === null || value === undefined) {
      return true
    }
    if (key === 'data') {
      return isRecord(value) && Object.values(value).every((v) => typeof v === 'string')
    }
    if (linkLists.has(key)) {
      return Array.isArray(value) && value.every(isLink)
    }
    return linkStrings.has(key) && typeof value === 'string'
  })
}
