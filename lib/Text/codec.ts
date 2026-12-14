import type { Block } from '@ttab/elephant-api/newsdoc'
import type { TBElement } from '@ttab/textbit'
import { deserializeHtml, serializeHtml } from '../shared/serialization'
import { createBlock } from '../codecKit'

/**
 * Transform a text Block into Slate Element
 */
export function transformText(element: Block): TBElement {
  const children = deserializeHtml(element.data?.text, element.type)

  return {
    // Must have id, if id is missing positioning in drag'n drop does not work
    id: element.id || crypto.randomUUID(),
    type: element.type,
    properties: element.role ? { role: element.role } : {},
    class: 'text',
    children
  }
}

/**
 * Transform a Slate Element into a text Block. `scope` names the links in it that carry no id;
 * a nested block's id need not be unique, so its parent passes its path.
 */
export function revertText(element: TBElement, scope?: string): Block {
  const text = serializeHtml(element, scope)

  return createBlock({
    id: element.id,
    type: 'core/text',
    role: typeof element?.properties?.role === 'string' ? element.properties.role : '',
    data: { text }
  })
}
