import { create } from '@bufbuild/protobuf'
import { describe, it, expect } from 'vitest'
import { BlockSchema } from '@ttab/elephant-api/newsdoc'
import type { TBElement, TBText } from '@ttab/textbit'
import { OrderedList, UnorderedList } from '../../lib/List'
import {
  transformOrderedList,
  transformUnorderedList,
  revertList
} from '../../lib/List/codec'

const orderedCodec = OrderedList().codec
const unorderedCodec = UnorderedList().codec
if (!orderedCodec || !unorderedCodec) {
  throw new Error('List plugins must expose a codec')
}

const cases = [
  {
    name: 'ordered',
    type: 'core/ordered-list',
    codec: orderedCodec,
    transform: transformOrderedList
  },
  {
    name: 'unordered',
    type: 'core/unordered-list',
    codec: unorderedCodec,
    transform: transformUnorderedList
  }
] as const

function listOf(type: string, ...items: Array<Array<TBText | TBElement>>): TBElement {
  return {
    id: 'list-split',
    class: 'text',
    type,
    children: items.map((children, i) => ({
      id: `item-${i + 1}`,
      class: 'text',
      type: `${type}/list-item`,
      children
    }))
  }
}

function link(text: string): TBElement {
  return {
    id: 'link-1',
    class: 'inline',
    type: 'core/link',
    properties: { url: 'https://example.com' },
    children: [{ text }]
  }
}

describe.each(cases)('$name list codec', ({ type, codec, transform }) => {
  it('round-trips id and list items in both directions', () => {
    const block = create(BlockSchema, {
      id: 'list-1',
      type,
      content: [
        create(BlockSchema, { id: 'item-1', type: 'core/text', data: { text: 'First' } }),
        create(BlockSchema, { id: 'item-2', type: 'core/text', data: { text: 'Second' } })
      ]
    })

    const element = transform(block)
    expect(element.id).toBe('list-1')
    expect(element.type).toBe(type)
    expect(element.children).toHaveLength(2)
    expect(element.children).toMatchObject([
      { id: 'item-1', type: `${type}/list-item`, children: [{ text: 'First' }] },
      { id: 'item-2', type: `${type}/list-item`, children: [{ text: 'Second' }] }
    ])

    const back = revertList(element)
    expect(back.id).toBe('list-1')
    expect(back.type).toBe(type)
    expect(back.content).toHaveLength(2)
    expect(back.content[0].id).toBe('item-1')
    expect(back.content[0].type).toBe('core/text')
    expect(back.content[0].data?.text).toBe('First')
    expect(back.content[1].id).toBe('item-2')
    expect(back.content[1].data?.text).toBe('Second')
  })

  it('assigns ids when the source block and items have none', () => {
    const element = codec.toElement(create(BlockSchema, {
      type,
      content: [create(BlockSchema, { type: 'core/text', data: { text: 'x' } })]
    }))

    expect(element.id).toBeTruthy()
    const item = (element.children as Array<{ id?: string }>)[0]
    expect(item.id).toBeTruthy()
  })

  it('exposes the codec through the plugin definition', () => {
    const block = create(BlockSchema, {
      id: 'list-2',
      type,
      content: [create(BlockSchema, { id: 'item-9', type: 'core/text', data: { text: 'y' } })]
    })
    const element = codec.toElement(block)
    expect(element.id).toBe('list-2')
    expect(element.type).toBe(type)
    expect(codec.fromElement(element).id).toBe('list-2')
  })

  it('saves the bold and italic of an item as HTML, keeping every word', () => {
    const element = listOf(type, [
      { text: 'Before ' },
      { text: 'bold', 'core/bold': true },
      { text: ' after' },
      { text: ' slanted', 'core/italic': true }
    ])

    expect(revertList(element).content[0].data?.text)
      .toBe('Before <strong>bold</strong> after<em> slanted</em>')
  })

  it('saves a link in an item as an anchor, also when the link opens the item', () => {
    const element = listOf(
      type,
      [{ text: '' }, link('linked'), { text: ' tail' }],
      [{ text: 'Read ' }, link('more'), { text: ' here' }]
    )

    const back = revertList(element)
    expect(back.content.map((item) => item.data?.text)).toEqual([
      '<a href="https://example.com" id="link-1">linked</a> tail',
      'Read <a href="https://example.com" id="link-1">more</a> here'
    ])
  })

  it('saves an item holding both a bold word and a link with every word in place', () => {
    const element = listOf(type, [
      { text: 'Läs ' },
      { text: 'mer', 'core/bold': true },
      { text: ' på ' },
      link('sajten'),
      { text: ' nu' }
    ])

    expect(revertList(element).content[0].data?.text).toBe(
      'Läs <strong>mer</strong> på <a href="https://example.com" id="link-1">sajten</a> nu'
    )
  })

  it('escapes & and < in a typed item, which the repository rejects raw', () => {
    const element = listOf(type, [{ text: 'H&M <b>x</b>' }])

    expect(revertList(element).content[0].data?.text).toBe('H&amp;M &lt;b&gt;x&lt;/b&gt;')
  })

  it('reads a stored item as HTML, so entities show as characters and tags as marks', () => {
    const block = create(BlockSchema, {
      id: 'list-3',
      type,
      content: [create(BlockSchema, {
        id: 'item-1',
        type: 'core/text',
        data: { text: 'H&amp;M <strong>x</strong>' }
      })]
    })

    const [item] = transform(block).children as TBElement[]
    expect(item.children).toEqual([{ text: 'H&M ' }, { text: 'x', 'core/bold': true }])
    expect(revertList(transform(block)).content[0].data?.text).toBe('H&amp;M <strong>x</strong>')
  })

  it('saves an unmarked item without markup-significant characters byte for byte', () => {
    const text = 'Fler än 3 000 personer, 12 procent fler – enligt SCB.'
    const block = create(BlockSchema, {
      id: 'list-5',
      type,
      content: [create(BlockSchema, { id: 'item-1', type: 'core/text', data: { text } })]
    })

    expect(revertList(transform(block)).content[0].data?.text).toBe(text)
  })

  it('keeps a line break standing alone between two marked runs in an item', () => {
    const block = create(BlockSchema, {
      id: 'list-6',
      type,
      content: [create(BlockSchema, {
        id: 'item-1',
        type: 'core/text',
        data: { text: '<strong>Före</strong>\n<em>efter</em>' }
      })]
    })

    expect(revertList(transform(block)).content[0].data?.text)
      .toBe('<strong>Före</strong>\n<em>efter</em>')
  })

  it('saves an item stored without text as an empty string, not undefined', () => {
    const block = create(BlockSchema, {
      id: 'list-4',
      type,
      content: [create(BlockSchema, { id: 'item-1', type: 'core/text' })]
    })

    expect(revertList(transform(block)).content[0].data?.text).toBe('')
  })
})
