import escapeHTML from 'escape-html'
import { NodeType, parse, type HTMLElement, type Node as HtmlNode } from 'node-html-parser'
import type { TreeElement, TreeNode } from './tree'

// The one place html is parsed or produced. The mirror module aliases this file away: html
// crosses its boundary as the tree, and the service owns the codec that matches these bytes.

export function treeToHtml(tree: TreeNode[]): string {
  return tree.map(nodeToHtml).join('')
}

function nodeToHtml(node: TreeNode): string {
  if ('text' in node) {
    return escapeHTML(node.text)
  }
  const attributes = Object.entries(node.attributes ?? {})
    .map(([name, value]) => ` ${name}="${escapeHTML(value)}"`)
    .join('')
  return `<${node.element}${attributes}>${treeToHtml(node.children)}</${node.element}>`
}

export function htmlToTree(html: string | undefined): TreeNode[] {
  return parse(html || '').childNodes.flatMap(toTreeNode)
}

function toTreeNode(node: HtmlNode): TreeNode[] {
  if (node.nodeType === NodeType.TEXT_NODE) {
    return [{ text: node.text }]
  }
  if (node.nodeType !== NodeType.ELEMENT_NODE) {
    return []
  }
  const el = node as HTMLElement
  const element: TreeElement = {
    element: el.rawTagName.toLowerCase(),
    children: el.childNodes.flatMap(toTreeNode)
  }
  const attributes = el.attributes
  if (Object.keys(attributes).length > 0) {
    element.attributes = { ...attributes }
  }
  return [element]
}
