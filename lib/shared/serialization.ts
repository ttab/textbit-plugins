import type { Descendant } from 'slate'
import type { TBElement, TBText } from '@ttab/textbit'
import { MARKS, MARK_ALIASES, type TreeNode } from './tree'
import { derivedId, htmlToTree, isText, sameMarks, textsOf, treeToHtml } from '../codecKit'
import { inlineCodecOfElement, inlineCodecOfType } from './inlines'

export type { MarkElement, TreeElement, TreeNode } from './tree'
export { HTML_KEYS, MARKS, registerMark } from './tree'
export { htmlToTree, treeToHtml } from '../codecKit'
export { registerInlineCodec, type InlineCodec } from './inlines'

/**
 * Serialize a Slate Descendant to plain text and HTML. An inline that got in
 * anyway keeps its words and marks but not itself
 */
export function serializeText(node: Descendant | undefined): { text: string, html_caption?: string } {
  if (!node || !('children' in node) || !Array.isArray(node.children)) {
    return { text: '' }
  }

  let text = ''
  const tree: TreeNode[] = []
  let hasFormattedText = false

  for (const [leaf] of textsOf(node)) {
    if (leaf.text) {
      text += leaf.text

      if (Object.keys(leaf).some((key) => key.startsWith('core/'))) {
        hasFormattedText = true
      }

      tree.push(...serializeNode(leaf))
    }
  }

  return {
    text,
    ...(hasFormattedText && { html_caption: treeToHtml(tree) })
  }
}

/**
 * Deserialize plain text or HTML back to Slate Descendant. A caption or byline
 * takes no inlines, so a link in the HTML keeps its words and marks but not itself
 */
export function deserializeText(input: string | { text: string, html_caption?: string } | undefined | null): Descendant {
  if (!input) {
    return { children: [{ text: '' }] } as Descendant
  }

  const text = typeof input === 'string' ? input : input.text
  // In the mirror module html is a parsed tree, and an empty one is truthy where '' is not.
  const html = typeof input === 'object' && input.html_caption?.length ? input.html_caption : null

  if (!html) {
    return { children: [{ text: text || '' }] } as Descendant
  }

  const children = deserializeHtml(html, 'core/text')
  const leaves = mergeLeaves(textsOf({ children } as TBElement))

  // Html with no words over a plain text with some would empty the caption and the next save
  // its plain text.
  const words = (s: string | undefined): boolean => (s ?? '').trim() !== ''
  const useHtml = leaves.length > 0 && (leaves.some((leaf) => words(leaf.text)) || !words(text))
  return {
    children: useHtml ? leaves : [{ text: text || '' }]
  } as Descendant
}

// Flattening an inline away can leave neighbours that differ only in their text
function mergeLeaves(entries: Iterable<[TBText, unknown]>): TBText[] {
  const leaves: TBText[] = []

  for (const [leaf] of entries) {
    const last = leaves[leaves.length - 1]
    if (last && sameMarks(last, leaf)) {
      leaves[leaves.length - 1] = { ...last, text: last.text + leaf.text }
    } else {
      leaves.push(leaf)
    }
  }

  return leaves
}

function markValue(leaf: TBText, key: string): unknown {
  const record = leaf as Record<string, unknown>
  const aliases = Object.entries(MARK_ALIASES).filter(([, mark]) => mark === key).map(([k]) => k)
  for (const candidate of [key, ...aliases]) {
    const value = record[candidate]
    if (value !== undefined && value !== false) {
      return value
    }
  }
  return undefined
}

function pickAttributes(value: unknown, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {}
  if (typeof value !== 'object' || value === null) {
    return out
  }
  for (const key of keys) {
    const v = (value as Record<string, unknown>)[key]
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      out[key] = String(v)
    }
  }
  return out
}

function serializeLeaf(leaf: TBText): TreeNode {
  let node: TreeNode = { text: leaf.text }
  for (const [key, mark] of Object.entries(MARKS)) {
    const value = markValue(leaf, key)
    if (value === undefined) {
      continue
    }
    const attributes = Array.isArray(mark.attributes)
      ? pickAttributes(value, mark.attributes)
      : mark.attributes
    node = {
      element: mark.element,
      ...(attributes && Object.keys(attributes).length > 0 ? { attributes } : {}),
      children: [node]
    }
  }
  return node
}

/** Names the inlines of one block that carry no id: its id, and how many it has named. */
export interface InlineScope {
  id: string
  named: number
}

/**
 * A node as the element tree its html is written from; `serializeHtml` writes the bytes. An inline
 * with no id is named from the scope's block and its order there, so every write names it alike.
 */
export function serializeNode(node: TBElement | TBText, scope?: InlineScope): TreeNode[] {
  if (isText(node)) {
    return [serializeLeaf(node)]
  }

  const children = joinTexts(Object.values(node.children || {}).flatMap(
    (child) => serializeNode(child, scope)
  ))
  const inline = inlineCodecOfType(node.type)
  if (!inline) {
    return children
  }

  return [inline.write(node.id ? node : { ...node, id: inlineId(scope) }, children)].flat()
}

// An inline written as its children leaves texts side by side that its html parses as one.
function joinTexts(nodes: TreeNode[]): TreeNode[] {
  const out: TreeNode[] = []
  for (const node of nodes) {
    const last = out[out.length - 1]
    if (last && 'text' in last && 'text' in node) {
      out[out.length - 1] = { text: last.text + node.text }
    } else {
      out.push(node)
    }
  }
  return out
}

function inlineId(scope: InlineScope | undefined): string {
  return scope ? derivedId(`${scope.id}\u0000inline\u0000${scope.named++}`) : crypto.randomUUID()
}

/** Html for a block's text; `scope` names its links with no id, by default the node's own id. */
export function serializeHtml(
  node: TBElement | TBText,
  scope = isText(node) ? '' : node.id
): string {
  return treeToHtml(serializeNode(node, scope ? { id: scope, named: 0 } : undefined))
}

/** Reads html, or a tree a host already parsed, into leaves and inlines. */
export function deserializeHtml(
  value: string | TreeNode[] | undefined,
  type: string
): Array<TBElement | TBText> {
  const tree = Array.isArray(value) ? value : htmlToTree(value)
  const out = tree.flatMap((node) => deserializeNode(node, {}, type))
  return out.length > 0 ? out : [{ text: '' }]
}

function markOf(element: string, attributes: Record<string, string>): [string, unknown] | null {
  for (const [key, mark] of Object.entries(MARKS)) {
    if (mark.element !== element) {
      continue
    }
    if (Array.isArray(mark.attributes)) {
      return [key, pickAttributes(attributes, mark.attributes)]
    }
    const fixed = Object.entries(mark.attributes ?? {})
    if (fixed.every(([k, v]) => attributes[k] === v)) {
      return [key, true]
    }
  }
  return null
}

export function deserializeNode(
  node: TreeNode,
  markAttributes: Record<string, unknown> = {},
  type: string
): Array<TBElement | TBText> {
  if ('text' in node) {
    return [{ ...markAttributes, text: node.text } as TBText]
  }

  const nodeAttributes = { ...markAttributes }
  const attributes = node.attributes ?? {}
  const mark = markOf(node.element, attributes)
  if (mark) {
    nodeAttributes[mark[0]] = mark[1]
  }

  const children = node.children.flatMap((child) => deserializeNode(child, nodeAttributes, type))

  if (children.length === 0) {
    children.push({ ...nodeAttributes, text: '' } as TBText)
  }

  const inline = inlineCodecOfElement(node.element)

  return inline ? [inline.read(attributes, children)] : children
}
