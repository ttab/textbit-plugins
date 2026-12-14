import type { Block } from '@ttab/elephant-api/newsdoc'
import { parseTableRows, revertTableRows } from './tableRows'
import type { TBElement } from '@ttab/textbit'
import { createBlock } from '../codecKit'

export const transformTable = (element: Block): TBElement => {
  const { id, data } = element
  const tableBody = data?.tbody || ''
  const rows = parseTableRows(tableBody)

  return {
    id: id || crypto.randomUUID(),
    class: 'block',
    type: 'core/table',
    ...(data?.meta && { properties: { meta: data.meta } }),
    children: rows
  } as TBElement
}

export function revertTable(element: TBElement): Block {
  const { id, children, properties } = element
  const tableChildren = children
  const htmlData = revertTableRows(tableChildren)

  return createBlock({
    id,
    type: 'core/table',
    data: {
      tbody: htmlData,
      // The schema requires meta, empty or not
      meta: typeof properties?.meta === 'string' ? properties.meta : ''
    }
  })
}
