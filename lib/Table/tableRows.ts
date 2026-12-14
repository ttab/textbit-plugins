import type { Descendant, TBElement } from '@ttab/textbit'
import type { TreeElement, TreeNode } from '../shared/tree'
import { htmlToTree, isElement, treeToHtml } from '../codecKit'

export interface TableRowElement {
  type: 'core/table/row'
  class: 'block'
  children: [{
    type: 'core/table/row/cell'
    class: 'text'
    children: [{ text: string }]
  }]
}

// The rows are read from and written as an element tree, so the mirror module, which carries no
// html parser, runs the same code: the browser's shared/html turns the tree into bytes, and the
// service does it for the module. What a table may hold is decided here, not by either parser.

/** Every `tr` at any depth, in document order, as a selector over the whole tree finds them. */
function rowsOf(nodes: TreeNode[], out: TreeElement[] = []): TreeElement[] {
  for (const node of nodes) {
    if ('text' in node) {
      continue
    }
    if (node.element === 'tr') {
      out.push(node)
    }
    rowsOf(node.children, out)
  }
  return out
}

function textOf(nodes: TreeNode[]): string {
  return nodes.map((node) => ('text' in node ? node.text : textOf(node.children))).join('')
}

// Attribute names are matched without regard to case, as html reads them.
function attributeOf(element: TreeElement, name: string): string | undefined {
  const key = Object.keys(element.attributes ?? {}).find((k) => k.toLowerCase() === name)
  return key === undefined ? undefined : element.attributes?.[key]
}

// In the mirror module the value is already the tree, typed as the string the codec reads.
export function parseTableRows(tablebody: string) {
  const rows = rowsOf(htmlToTree(tablebody))

  return rows.map((row) => {
    const cells = row.children.filter((node): node is TreeElement => !('text' in node))

    // Handle empty rows, will be displayed a 'unknown object'
    if (cells.length === 0) {
      return {
        type: 'core/table/row/error',
        class: 'block',
        children: [{ text: '' }]
      }
    }

    return {
      type: 'core/table/row',
      class: 'block',
      children: cells.map((cell) => {
        const element: TBElement = {
          type: 'core/table/row/cell',
          class: 'text',
          children: [{ text: textOf(cell.children).trim() }]
        }

        const colspan = attributeOf(cell, 'colspan')
        const rowspan = attributeOf(cell, 'rowspan')

        if (colspan || rowspan) {
          element.properties = {
            ...(colspan ? { colspan } : {}),
            ...(rowspan ? { rowspan } : {})
          }
        }

        return element
      })
    }
  })
}

function leafText(node: unknown): string {
  if (typeof node !== 'object' || node === null) {
    return ''
  }
  if (typeof (node as { text?: unknown }).text === 'string') {
    return (node as { text: string }).text
  }
  const children = (node as { children?: unknown }).children
  return Array.isArray(children) ? children.map(leafText).join('') : ''
}

export function revertTableRows(data: Descendant[]) {
  const tree: TreeNode[] = (data as TBElement[]).filter((d) => d.type === 'core/table/row')
    .map((d): TreeElement => ({
      element: 'tr',
      children: ((d).children as TBElement[]).map((cell): TreeElement => {
        if (!isElement(cell)) {
          return { element: 'td', children: [] }
        }

        const props = cell.properties as Record<string, string> | undefined
        const attributes: Record<string, string> = {
          ...(props?.colspan ? { colspan: props.colspan } : {}),
          ...(props?.rowspan ? { rowspan: props.rowspan } : {})
        }
        const text = leafText(cell)

        return {
          element: 'td',
          ...(Object.keys(attributes).length > 0 ? { attributes } : {}),
          children: text ? [{ text }] : []
        }
      })
    }))
  return treeToHtml(tree)
}
