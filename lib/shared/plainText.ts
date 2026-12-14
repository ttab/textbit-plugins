import type { TBElement } from '@ttab/textbit'
import type { Descendant } from 'slate'
import { isText } from '../codecKit'

/**
 * The words of every leaf under a node, inlines included. Unlike Node.string, a leaf
 * seeded without text reads as empty rather than throwing
 */
export function plainText(node: TBElement | Descendant): string {
  if (isText(node)) {
    return node.text
  }

  return Array.isArray(node.children) ? node.children.map(plainText).join('') : ''
}
