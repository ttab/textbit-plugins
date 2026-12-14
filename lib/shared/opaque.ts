import type { JsonValue } from '@bufbuild/protobuf'
import type { Block } from '@ttab/elephant-api/newsdoc'
import type { TBElement } from '@ttab/textbit'
import type { TreeNode } from './tree'
import { blockFromJson, blockToJson, treeToHtml } from '../codecKit'

/** Carries a block no codec can render, so the document is written back without losing it. */
export const OPAQUE_TYPE = 'x-collab/opaque'

// Block.toJson throws on an incomplete message, and a carrier that throws defeats itself, so a
// malformed block is carried as it arrived.

function carriedPayload(block: Block): string {
  try {
    return JSON.stringify(blockToJson(block))
  } catch {
    try {
      return JSON.stringify(block)
    } catch {
      return ''
    }
  }
}

export function toOpaqueElement(block: Block): TBElement {
  return {
    id: block.id || crypto.randomUUID(),
    type: OPAQUE_TYPE,
    class: 'void',
    properties: { original: carriedPayload(block) },
    children: [{ text: '' }]
  }
}

export function isOpaqueElement(element: TBElement): boolean {
  return element.type === OPAQUE_TYPE
}

// The mirror module carries a block as the host handed it, html values as element trees, and its
// carrier can reach a browser through staging: a factbox's nested image is one. A map value is a
// string, so an array is such a tree, and is written back as the html it stands for. In the
// module treeToHtml leaves the tree for the host to serialise.
function withHtmlValues(value: unknown): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return value
  }

  const block = { ...(value as Record<string, unknown>) }
  const data = block.data
  if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
    block.data = Object.fromEntries(Object.entries(data).map(([key, v]) => (
      [key, Array.isArray(v) ? treeToHtml(v as TreeNode[]) : v]
    )))
  }
  for (const kind of ['content', 'meta', 'links']) {
    if (Array.isArray(block[kind])) {
      block[kind] = (block[kind] as unknown[]).map(withHtmlValues)
    }
  }
  return block
}

// Undefined rather than a throw: on the read path nothing may stop the document opening.
export function fromOpaqueElement(element: TBElement): Block | undefined {
  const original = element.properties?.original

  if (!isOpaqueElement(element) || typeof original !== 'string') {
    return undefined
  }

  try {
    const block = blockFromJson(withHtmlValues(JSON.parse(original)) as JsonValue)

    if (typeof element.id === 'string' && element.id !== '') {
      block.id = element.id
    }

    return block
  } catch {
    return undefined
  }
}
