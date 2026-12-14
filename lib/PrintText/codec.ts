import type { Block } from '@ttab/elephant-api/newsdoc'
import type { TBElement, TBText } from '@ttab/textbit'
import { plainText } from '../shared/plainText'
import { deserializeHtml, serializeHtml } from '../shared/serialization'
import { createBlock, textsOf } from '../codecKit'

export function transformPrintText(element: Block): TBElement {
  const { id, data } = element
  const children: TBElement[] = [
    {
      id: id || crypto.randomUUID(),
      class: 'text',
      type: 'tt/print-text/text',
      children: deserializeHtml(data.text, 'tt/print-text/text')
    },
    {
      id: id || crypto.randomUUID(),
      class: 'text',
      type: 'tt/print-text/role',
      children: [{ text: element.role }]
    }
  ]

  return {
    // Must have id, if id is missing positioning in drag'n drop does not work
    id: element.id || crypto.randomUUID(),
    type: element.type,
    properties: element.role ? { role: element.role } : {},
    class: 'text',
    children
  }
}

export function revertPrintText(element: TBElement): Block {
  const children = (element.children || []) as TBElement[]
  const printTextNode = children.find((child) => child.type === 'tt/print-text/text')
  const printText = printTextNode
    ? serializeHtml(trimEdges(printTextNode), element.id || printTextNode.id)
    : ''
  const printRoleNode = children.find((child) => child.type === 'tt/print-text/role')
  const printRole = printRoleNode ? plainText(printRoleNode) : ''

  return createBlock({
    id: element.id,
    type: 'tt/print-text',
    role: printRole,
    data: { text: printText }
  })
}

// Trimmed on the words, not the HTML, so whitespace inside an edge mark or link goes too
function trimEdges(node: TBElement): TBElement {
  const copy = structuredClone(node)
  const leaves = Array.from(textsOf(copy), ([leaf]) => leaf)

  trimLeaves(leaves, (text) => text.trimStart())
  trimLeaves(leaves.reverse(), (text) => text.trimEnd())

  return copy
}

function trimLeaves(leaves: TBText[], trim: (text: string) => string): void {
  for (const leaf of leaves) {
    leaf.text = trim(leaf.text)
    if (leaf.text) {
      return
    }

    // An emptied leaf would otherwise still serialize its marks
    for (const key of Object.keys(leaf)) {
      if (key !== 'text') {
        Reflect.deleteProperty(leaf, key)
      }
    }
  }
}
