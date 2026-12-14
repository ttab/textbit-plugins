import type { Block } from '@ttab/elephant-api/newsdoc'
import type { TBElement } from '@ttab/textbit'
import { deserializeHtml, serializeHtml } from '../shared/serialization'
import { toString } from '../shared/toString'
import { childScopes, createBlock, derivedId } from '../codecKit'

function transformList(element: Block, listType: 'core/unordered-list' | 'core/ordered-list'): TBElement {
  const itemType = `${listType}/list-item`

  return {
    id: element.id || crypto.randomUUID(),
    class: 'text',
    type: listType,
    children: element.content.map((child: Block) => {
      return {
        id: child.id || crypto.randomUUID(),
        class: 'text',
        type: itemType,
        children: deserializeHtml(child.data.text, itemType)
      }
    })
  }
}

export function transformUnorderedList(element: Block): TBElement {
  return transformList(element, 'core/unordered-list')
}

export function transformOrderedList(element: Block): TBElement {
  return transformList(element, 'core/ordered-list')
}

/**
 * `scope` is where the list sits: it names a list with no id, so every revert names it alike, and
 * the links with no id in its items.
 */
export function revertList(transformedList: TBElement, scope?: string): Block {
  const id = transformedList.id || (scope ? derivedId(scope) : crypto.randomUUID())
  const items = transformedList.children as TBElement[]
  const scopes = childScopes(scope ?? id, items)
  return createBlock({
    id,
    type: transformedList.type,
    content: items.map((item, index) => {
      return createBlock({
        id: toString(item.id),
        type: 'core/text',
        data: { text: serializeHtml(item, scopes[index]) }
      })
    })
  })
}

