import { create } from '@bufbuild/protobuf'
import { describe, it, expect } from 'vitest'
import { BlockSchema } from '@ttab/elephant-api/newsdoc'
import type { TBElement } from '@ttab/textbit'
import { Table } from '../../lib/Table'
import { transformTable, revertTable } from '../../lib/Table/codec'

const codec = Table().codec
if (!codec) {
  throw new Error('Table plugin must expose a codec')
}

describe('Table codec', () => {
  it('round-trips id and a 2x2 table in both directions', () => {
    const tbody = '<tr><td>A1</td><td>B1</td></tr><tr><td>A2</td><td>B2</td></tr>'
    const block = create(BlockSchema, {
      id: 'table-1',
      type: 'core/table',
      data: { tbody }
    })

    const element = transformTable(block)
    expect(element.id).toBe('table-1')
    expect(element.type).toBe('core/table')
    expect(element.children).toMatchObject([
      {
        type: 'core/table/row',
        children: [
          { type: 'core/table/row/cell', children: [{ text: 'A1' }] },
          { type: 'core/table/row/cell', children: [{ text: 'B1' }] }
        ]
      },
      {
        type: 'core/table/row',
        children: [
          { type: 'core/table/row/cell', children: [{ text: 'A2' }] },
          { type: 'core/table/row/cell', children: [{ text: 'B2' }] }
        ]
      }
    ])

    const back = revertTable(element)
    expect(back.id).toBe('table-1')
    expect(back.type).toBe('core/table')
    expect(back.data?.tbody).toBe(tbody)
  })

  it('preserves colspan and rowspan through a round-trip', () => {
    const tbody = '<tr><td colspan="2">Wide</td></tr><tr><td>A</td><td rowspan="2">B</td></tr>'
    const element = transformTable(create(BlockSchema, {
      id: 'table-2',
      type: 'core/table',
      data: { tbody }
    }))
    expect(revertTable(element).data?.tbody).toBe(tbody)
  })

  it('writes cell text back escaped, so < and & survive the next load', () => {
    const tbody = '<tr><td>a &lt;b&gt; c</td><td>x &amp; y</td></tr>'
    const element = transformTable(create(BlockSchema, {
      id: 'table-4',
      type: 'core/table',
      data: { tbody }
    }))
    expect(element.children).toMatchObject([{
      children: [{ children: [{ text: 'a <b> c' }] }, { children: [{ text: 'x & y' }] }]
    }])

    const back = revertTable(element).data?.tbody
    expect(back).toBe(tbody)

    const reloaded = transformTable(create(BlockSchema, {
      id: 'table-4',
      type: 'core/table',
      data: { tbody: back }
    }))
    expect(reloaded.children).toEqual(element.children)
  })

  it('escapes colspan and rowspan values written into attributes', () => {
    const tbody = '<tr><td colspan="2&quot; a=&quot;x" rowspan="1&quot; b=&quot;y">A</td></tr>'
    const element = transformTable(create(BlockSchema, {
      id: 'table-5',
      type: 'core/table',
      data: { tbody }
    }))
    expect(revertTable(element).data?.tbody).toBe(tbody)
  })

  it('carries data.meta through a round-trip', () => {
    const element = transformTable(create(BlockSchema, {
      id: 'table-6',
      type: 'core/table',
      data: { tbody: '<tr><td>A</td></tr>', meta: 'källa: SCB' }
    }))
    expect(revertTable(element).data).toEqual({ tbody: '<tr><td>A</td></tr>', meta: 'källa: SCB' })
  })

  it('writes an empty data.meta, which the schema requires, for a table that had none', () => {
    const element = transformTable(create(BlockSchema, {
      id: 'table-7',
      type: 'core/table',
      data: { tbody: '<tr><td>A</td></tr>' }
    }))
    expect(revertTable(element).data).toEqual({ tbody: '<tr><td>A</td></tr>', meta: '' })
  })

  it('writes an empty data.meta for a table built in the editor, such as a paste', () => {
    const pasted: TBElement = {
      id: 'table-8',
      class: 'block',
      type: 'core/table',
      properties: { type: 'core/table', rel: 'table', text: 'A' },
      children: [{
        id: 'row-1',
        type: 'core/table/row',
        class: 'block',
        children: [{
          id: 'cell-1',
          type: 'core/table/row/cell',
          class: 'text',
          children: [{ text: 'A' }]
        }]
      }]
    }
    expect(revertTable(pasted).data).toEqual({ tbody: '<tr><td>A</td></tr>', meta: '' })
  })

  it('assigns an id when the source block has none', () => {
    const element = codec.toElement(create(BlockSchema, {
      type: 'core/table',
      data: { tbody: '<tr><td>x</td></tr>' }
    }))
    expect(element.id).toBeTruthy()
  })

  it('exposes the codec through the plugin definition', () => {
    const block = create(BlockSchema, {
      id: 'table-3',
      type: 'core/table',
      data: { tbody: '<tr><td>y</td></tr>' }
    })
    const element = codec.toElement(block)
    expect(element.id).toBe('table-3')
    expect(codec.fromElement(element).id).toBe('table-3')
  })
})
