import { create } from '@bufbuild/protobuf'
import { describe, it, expect } from 'vitest'
import { BlockSchema } from '@ttab/elephant-api/newsdoc'
import type { TBElement, TBText } from '@ttab/textbit'
import { PrintText } from '../../lib/PrintText'
import { transformPrintText, revertPrintText } from '../../lib/PrintText/codec'
import {
  transformPrintArticle,
  revertPrintArticle
} from '../../lib/PrintText/printArticleCodec'

const codec = PrintText().codec
if (!codec) {
  throw new Error('PrintText plugin must expose a codec')
}

describe('PrintText codec', () => {
  it('round-trips id, role and text in both directions', () => {
    const block = create(BlockSchema, {
      id: 'pt-1',
      type: 'tt/print-text',
      role: 'kicker',
      data: { text: 'Print me' }
    })

    const element = transformPrintText(block)
    expect(element.id).toBe('pt-1')
    expect(element.type).toBe('tt/print-text')
    expect(element.children).toMatchObject([
      { type: 'tt/print-text/text', children: [{ text: 'Print me' }] },
      { type: 'tt/print-text/role', children: [{ text: 'kicker' }] }
    ])

    const back = revertPrintText(element)
    expect(back.id).toBe('pt-1')
    expect(back.type).toBe('tt/print-text')
    expect(back.role).toBe('kicker')
    expect(back.data?.text).toBe('Print me')
  })

  it('saves the bold and italic of print text as HTML, keeping every word', () => {
    const element = transformPrintText(create(BlockSchema, {
      id: 'pt-3',
      type: 'tt/print-text',
      role: 'body',
      data: { text: 'placeholder' }
    }))
    const [textChild] = element.children as TBElement[]
    textChild.children = [
      { text: ' Before ' },
      { text: 'bold', 'core/bold': true },
      { text: ' and ' },
      { text: 'slanted', 'core/italic': true },
      { text: ' after ' }
    ]

    const back = revertPrintText(element)
    expect(back.data?.text).toBe('Before <strong>bold</strong> and <em>slanted</em> after')
    expect(back.role).toBe('body')
  })

  it('trims inside an edge mark, drops a mark left empty and leaves the element as typed', () => {
    const element = transformPrintText(create(BlockSchema, {
      id: 'pt-9',
      type: 'tt/print-text',
      role: 'body',
      data: { text: 'placeholder' }
    }))
    const [textChild] = element.children as TBElement[]
    textChild.children = [
      { text: '  ', 'core/italic': true },
      { text: ' Hello ', 'core/bold': true },
      { text: 'world ', 'core/italic': true },
      { text: ' ', 'core/bold': true }
    ]

    expect(revertPrintText(element).data?.text)
      .toBe('<strong>Hello </strong><em>world</em>')
    expect(textChild.children).toHaveLength(4)
    expect((textChild.children as TBText[])[1].text).toBe(' Hello ')
  })

  it('escapes & and < in typed print text and leaves the role plain', () => {
    const element = transformPrintText(create(BlockSchema, {
      id: 'pt-5',
      type: 'tt/print-text',
      role: 'A & B',
      data: { text: 'placeholder' }
    }))
    const [textChild] = element.children as TBElement[]
    textChild.children = [{ text: 'A & B < C' }]

    const back = revertPrintText(element)
    expect(back.data?.text).toBe('A &amp; B &lt; C')
    expect(back.role).toBe('A & B')
  })

  it('reads stored print text as HTML, so entities show as characters and tags as marks', () => {
    const block = create(BlockSchema, {
      id: 'pt-6',
      type: 'tt/print-text',
      role: 'body',
      data: { text: 'H&amp;M <em>x</em>' }
    })

    const [textChild] = transformPrintText(block).children as TBElement[]
    expect(textChild.children).toEqual([{ text: 'H&M ' }, { text: 'x', 'core/italic': true }])
    expect(revertPrintText(transformPrintText(block)).data?.text).toBe('H&amp;M <em>x</em>')
  })

  it('saves unmarked print text without markup-significant characters byte for byte', () => {
    const text = 'Fler än 3 000 personer – enligt SCB.'
    const block = create(BlockSchema, { id: 'pt-7', type: 'tt/print-text', role: 'body', data: { text } })

    expect(revertPrintText(transformPrintText(block)).data?.text).toBe(text)
  })

  it('takes the text from the text child by type, also when the role child comes first', () => {
    const element = transformPrintText(create(BlockSchema, {
      id: 'pt-8',
      type: 'tt/print-text',
      role: 'kicker',
      data: { text: 'Print me' }
    }))
    element.children = [...(element.children as TBElement[])].reverse()

    const back = revertPrintText(element)
    expect(back.data?.text).toBe('Print me')
    expect(back.role).toBe('kicker')
  })

  it('keeps the whole role when a mark splits it', () => {
    const element = transformPrintText(create(BlockSchema, {
      id: 'pt-4',
      type: 'tt/print-text',
      role: 'placeholder',
      data: { text: 'Print me' }
    }))
    const roleChild = (element.children as TBElement[])
      .find((child) => child.type === 'tt/print-text/role')
    if (!roleChild) {
      throw new Error('PrintText element must have a role child')
    }
    roleChild.children = [{ text: 'sub' }, { text: 'head', 'core/bold': true }]

    expect(revertPrintText(element).role).toBe('subhead')
  })

  it('assigns an id when the source block has none', () => {
    const element = codec.toElement(
      create(BlockSchema, { type: 'tt/print-text', data: { text: 'x' } })
    )
    expect(element.id).toBeTruthy()
  })

  it('exposes the codec through the plugin definition', () => {
    const block = create(BlockSchema, {
      id: 'pt-2',
      type: 'tt/print-text',
      data: { text: 'y' }
    })
    const element = codec.toElement(block)
    expect(element.id).toBe('pt-2')
    expect(codec.fromElement(element).id).toBe('pt-2')
  })
})

describe('PrintArticle codec', () => {
  it('round-trips id, title, name, date and meta', () => {
    const block = create(BlockSchema, {
      id: 'pa-1',
      type: 'tt/print-article',
      title: 'Front page',
      name: 'page-1',
      data: { date: '2026-06-10' },
      meta: [
        create(BlockSchema, {
          type: 'tt/article-layout',
          data: { status: 'done' }
        })
      ]
    })

    const element = transformPrintArticle(block)
    expect(element.id).toBe('pa-1')
    expect(element.type).toBe('tt/print-article')
    expect(element.properties).toMatchObject({
      date: '2026-06-10',
      name: 'page-1',
      title: 'Front page'
    })

    const back = revertPrintArticle(element)
    expect(back.id).toBe('pa-1')
    expect(back.type).toBe('tt/print-article')
    expect(back.title).toBe('Front page')
    expect(back.name).toBe('page-1')
    expect(back.data?.date).toBe('2026-06-10')
    expect(back.meta).toHaveLength(1)
    expect(back.meta[0].type).toBe('tt/article-layout')
    expect(back.meta[0].data?.status).toBe('done')
  })

  it('assigns an id when the source block has none', () => {
    const element = transformPrintArticle(
      create(BlockSchema, { type: 'tt/print-article', data: { date: '2026-01-01' } })
    )
    expect(element.id).toBeTruthy()
  })
})
