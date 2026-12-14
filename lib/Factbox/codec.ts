import type { Block } from '@ttab/elephant-api/newsdoc'
import type { TBElement } from '@ttab/textbit'
import { plainText } from '../shared/plainText'
import { toString } from '../shared/toString'
import { parseCarriedLinks } from '../shared/carriedLinks'
import { transformText, revertText } from '../Text/codec'
import {
  transformUnorderedList,
  transformOrderedList,
  revertList
} from '../List/codec'
import { fromOpaqueElement, isOpaqueElement, toOpaqueElement } from '../shared/opaque'
import { childScopes, createBlock, isElement } from '../codecKit'

// Factbox bodies hold text and lists - the only types the factbox editor offers - so the
// nested dispatch is local instead of the full block dispatcher. The schema also permits a
// table, which no factbox editor plugin renders, and an import client can write anything
// else; both are carried opaquely, since unrenderable is not a reason to lose a block.
function transformContent(content: Block[]): TBElement[] {
  return content.map((block) => {
    switch (block.type) {
      case 'core/text':
        return transformText(block)
      case 'core/unordered-list':
        return transformUnorderedList(block)
      case 'core/ordered-list':
        return transformOrderedList(block)
      default:
        return toOpaqueElement(block)
    }
  })
}

const EMBEDDED_COMPOSITE = /:embedded:\d+$/

const isValidSourceUuid = (uuid: string | undefined): uuid is string => {
  return !!uuid && !EMBEDDED_COMPOSITE.test(uuid)
}

const isSourceLink = (link: Block): boolean => link.rel === 'source'

export const transformFactbox = (element: Block): TBElement => {
  const { id, data, title, content = [], links = [] } = element
  const sourceUuid = links.find(isSourceLink)?.uuid

  return {
    id: id || crypto.randomUUID(),
    class: 'block',
    type: 'core/factbox',
    properties: {
      byline: data?.byline,
      ...(data?.text !== undefined && { text: toString(data.text) }),
      ...(data?.original_updated !== undefined && { original_updated: data.original_updated }),
      ...(data?.original_version !== undefined && { original_version: data.original_version }),
      ...(isValidSourceUuid(sourceUuid) && { original_id: sourceUuid }),
      ...(links.length > 0 && { links: JSON.stringify(links) })
    },
    children: [
      {
        id: crypto.randomUUID(),
        class: 'text',
        type: 'core/factbox/title',
        children: [
          {
            text: title
          }
        ]
      },
      {
        id: crypto.randomUUID(),
        class: 'block',
        type: 'core/factbox/body',
        children: [
          ...transformContent(content)
        ]
      }
    ]
  }
}

interface Data {
  [key: string]: string
}

export function revertFactbox(element: TBElement): Block {
  const factboxTitle = (element.children as TBElement[]).find((child) => {
    return isElement(child) && child.type === 'core/factbox/title'
  })
  const factboxBody = (element.children as TBElement[]).find((child) => {
    return isElement(child) && child.type === 'core/factbox/body'
  })

  const { id, properties } = element
  const title = factboxTitle ? plainText(factboxTitle) : ''
  const children = (factboxBody?.children as TBElement[] | undefined) ?? []
  const scopes = id ? childScopes(id, children) : []
  const body = children
    .map((child, index) => {
      const scope = scopes[index]
      if (child.type === 'core/unordered-list' || child.type === 'core/ordered-list') {
        return revertList(child, scope)
      }

      if (isOpaqueElement(child)) {
        const carried = fromOpaqueElement(child)

        // revertText on a carrier yields an empty paragraph - its children are [{text: ''}] -
        // so a silent fallback writes that over content the editor never showed. Only our own
        // serialization can produce an unreadable carrier, and the read path still degrades
        // rather than throws, so the document opens either way.
        if (!carried) {
          throw new Error(`Unreadable opaque block in factbox body: ${child.id}`)
        }

        return carried
      }

      return revertText(child, scope)
    })

  const data: Data = {}

  // Adding properties conditionally instead of setting them from the get-go,
  // because of validation error; some fields cannot be left empty
  if (properties?.byline) {
    data.byline = toString(properties?.byline)
  }
  if (properties?.original_updated) {
    data.original_updated = toString(properties?.original_updated)
  }
  if (properties?.original_version) {
    data.original_version = toString(properties?.original_version)
  }

  const sourceUuid = properties?.original_id ? toString(properties.original_id) : undefined

  return createBlock({
    id,
    type: 'core/factbox',
    title: toString(title),
    data,
    links: revertLinks(toString(properties?.links), sourceUuid),
    content: body
  })
}

function revertLinks(carried: string, sourceUuid: string | undefined): Block[] {
  const links = parseCarriedLinks(carried).map((link) => createBlock(link))
  const at = links.findIndex(isSourceLink)

  if (!isValidSourceUuid(sourceUuid)) {
    return links.filter((link) => !isSourceLink(link))
  }

  if (links[at]?.uuid === sourceUuid) {
    return links
  }

  const source = createBlock({ rel: 'source', uuid: sourceUuid })
  return at < 0
    ? [source, ...links]
    : [...links.slice(0, at), source, ...links.slice(at + 1)]
}
