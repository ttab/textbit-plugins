import { describe, it, expect } from 'vitest'
import type { TBElement, TBText } from '@ttab/textbit'
import { revertText } from '../../lib/Text/codec'
import { revertFactbox } from '../../lib/Factbox/codec'
import { revertPrintText } from '../../lib/PrintText/codec'
import { derivedId } from '../../lib/shared/derivedId'

const link = (words: string): TBElement => ({
  type: 'core/link',
  class: 'inline',
  properties: { url: 'https://example.se' },
  children: [{ text: words }]
}) as unknown as TBElement

const paragraph = (id: string | undefined, ...children: Array<TBElement | TBText>): TBElement => ({
  ...(id === undefined ? {} : { id }),
  type: 'core/text',
  class: 'text',
  children
}) as TBElement

const list = (...items: TBElement[]): TBElement => ({
  type: 'core/unordered-list',
  class: 'text',
  children: items.map((item) => ({ ...item, type: 'core/unordered-list/list-item' }))
}) as TBElement

const factbox = (id: string, ...body: TBElement[]): TBElement => ({
  id,
  type: 'core/factbox',
  class: 'block',
  properties: {},
  children: [
    { type: 'core/factbox/title', class: 'text', children: [{ text: 'Fakta' }] },
    { type: 'core/factbox/body', class: 'block', children: body }
  ]
}) as TBElement

const linkIds = (html: string): string[] =>
  Array.from(html.matchAll(/id="([^"]+)"/g), (match) => match[1])

describe('derivedId', () => {
  it('gives a version 8 uuid for every seed, a word with leading zeros included', () => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    const seeds = Array.from({ length: 64 }, (_, i) => `block-${i}\u0000inline\u0000${i}`)

    for (const seed of seeds) {
      expect(derivedId(seed)).toMatch(uuid)
    }
  })

  it('names a seed alike in every build, so a hash change cannot pass unnoticed', () => {
    expect(derivedId('fb-1\u0000content\u00000')).toBe('afcee79a-2f2e-801c-aafa-7795aead1ede')
  })
})

describe('an element with no id, met while reverting existing content', () => {
  it('a link is named from its block and position, the same on every revert', () => {
    const text = paragraph('p1', { text: 'Se ' }, link('en'), { text: ' och ' }, link('två'))
    const ids = linkIds(revertText(text).data.text)

    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
    expect(linkIds(revertText(structuredClone(text)).data.text)).toEqual(ids)
    expect(linkIds(revertText({ ...text, id: 'p2' }).data.text)).not.toContain(ids[0])
  })

  it('a link keeps the id it has', () => {
    const text = paragraph('p1', { ...link('en'), id: 'link-1' } as TBElement)

    expect(linkIds(revertText(text).data.text)).toEqual(['link-1'])
  })

  it('a list in a factbox body is named from the factbox and its position, the same every time',
    () => {
      const box = factbox('fb-1', list(paragraph('i1', link('en'))), list(paragraph(undefined)))
      const first = revertFactbox(box)
      const again = revertFactbox(structuredClone(box))
      const ids = first.content.map((b) => b.id)

      expect(ids.every((id) => id !== '')).toBe(true)
      expect(new Set(ids).size).toBe(2)
      expect(again.content.map((b) => b.id)).toEqual(ids)
      expect(revertFactbox({ ...box, id: 'fb-2' }).content[0].id).not.toBe(ids[0])
    })

  it('a link in a factbox text or list item with no id is named the same every time', () => {
    const box = factbox(
      'fb-1', paragraph(undefined, link('a')), list(paragraph(undefined, link('b')))
    )
    const html = (block: ReturnType<typeof revertFactbox>): string[] => [
      ...linkIds(block.content[0].data.text),
      ...linkIds(block.content[1].content[0].data.text)
    ]
    const ids = html(revertFactbox(box))

    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
    expect(html(revertFactbox(structuredClone(box)))).toEqual(ids)
  })

  it('links in two factbox paragraphs sharing an id are named apart', () => {
    const box = factbox('fb-1', paragraph('p', link('a')), paragraph('p', link('b')))
    const ids = revertFactbox(box).content.flatMap((b) => linkIds(b.data.text))

    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })

  it('a link in a factbox paragraph is named apart from one in a body paragraph of its id', () => {
    const top = linkIds(revertText(paragraph('p', link('a'))).data.text)
    const nested = linkIds(revertFactbox(factbox('fb-1', paragraph('p', link('b'))))
      .content[0].data.text)

    expect(nested).toHaveLength(1)
    expect(nested).not.toEqual(top)
  })

  it('links in two list items sharing an id are named apart', () => {
    const box = factbox('fb-1', list(paragraph('i', link('a')), paragraph('i', link('b'))))
    const ids = revertFactbox(box).content[0].content.flatMap((item) => linkIds(item.data.text))

    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })

  it('a factbox list with no id keeps its id when a paragraph is added above it', () => {
    const before = factbox('fb-1', paragraph('a'), list(paragraph('i', link('x'))))
    const after = factbox(
      'fb-1', paragraph('new'), paragraph('a'), list(paragraph('i', link('x')))
    )

    expect(revertFactbox(after).content[2].id).toBe(revertFactbox(before).content[1].id)
  })

  it('links in two list items with no id are named apart', () => {
    const box = factbox(
      'fb-1', list(paragraph(undefined, link('a')), paragraph(undefined, link('b')))
    )
    const items = revertFactbox(box).content[0].content
    const ids = items.flatMap((item) => linkIds(item.data.text))

    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })

  it('a link in print text is named from the print text block, the same every time', () => {
    const printText: TBElement = {
      id: 'pt-1',
      type: 'tt/print-text',
      class: 'text',
      children: [
        { type: 'tt/print-text/text', class: 'text', children: [link('rubrik')] },
        { type: 'tt/print-text/role', class: 'text', children: [{ text: 'heading' }] }
      ]
    } as TBElement
    const ids = linkIds(revertPrintText(printText).data.text)

    expect(ids).toHaveLength(1)
    expect(linkIds(revertPrintText(structuredClone(printText)).data.text)).toEqual(ids)
    expect(linkIds(revertPrintText({ ...printText, id: 'pt-2' }).data.text)).not.toEqual(ids)
  })

  it('print text with no text child reverts to empty text', () => {
    const printText: TBElement = {
      id: 'pt-1',
      type: 'tt/print-text',
      class: 'text',
      children: [{ type: 'tt/print-text/role', class: 'text', children: [{ text: 'heading' }] }]
    } as TBElement

    expect(revertPrintText(printText).data.text).toBe('')
  })
})
