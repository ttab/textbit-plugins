import type { TBElement, TBText } from '@ttab/textbit'
import type { TreeNode } from './tree'

/**
 * How an inline element is written to and read from the html of a text block. A plugin that
 * brings an inline registers one with registerInlineCodec, in every bundle that runs the text
 * codec: the app and the mirror module.
 */
export interface InlineCodec {
  /** The inline's type in the editor, such as core/link. */
  type: string
  /** The html element it is written as. */
  element: string
  /** The element tree of the inline, around its children's, or only the children. */
  write: (node: TBElement, children: TreeNode[]) => TreeNode | TreeNode[]
  /** The inline, from its element's attributes and its children. */
  read: (attributes: Record<string, string>, children: Array<TBElement | TBText>) => TBElement
}

const byType = new Map<string, InlineCodec>()
const byElement = new Map<string, InlineCodec>()

/** Makes the text codec write and read an inline. A later codec for a type replaces the earlier. */
export function registerInlineCodec(codec: InlineCodec): void {
  const previous = byType.get(codec.type)
  if (previous) {
    byElement.delete(previous.element)
  }
  byType.set(codec.type, codec)
  byElement.set(codec.element, codec)
}

export function inlineCodecOfType(type: string): InlineCodec | undefined {
  return byType.get(type)
}

export function inlineCodecOfElement(element: string): InlineCodec | undefined {
  return byElement.get(element)
}

function propertiesOf(node: TBElement): Record<string, unknown> {
  return typeof node.properties === 'object' ? node.properties : {}
}

registerInlineCodec({
  type: 'core/link',
  element: 'a',
  write: (node, children) => {
    const url = propertiesOf(node).url
    // The tool inserts the link before its address is typed; the repository rejects href="".
    if (typeof url !== 'string' || url === '') {
      return children
    }
    return {
      element: 'a',
      attributes: { href: encodeURI(url), id: node.id || crypto.randomUUID() },
      children
    }
  },
  read: (attributes, children) => ({
    id: attributes.id || crypto.randomUUID(),
    class: 'inline',
    type: 'core/link',
    properties: {
      url: decodeURI(attributes.href || '')
    },
    children
  })
})
