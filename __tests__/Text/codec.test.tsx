import { create } from '@bufbuild/protobuf'
import { describe, it, expect } from 'vitest'
import { BlockSchema } from '@ttab/elephant-api/newsdoc'
import type { TBElement } from '@ttab/textbit'
import { Text } from '../../lib/Text'
import { transformText, revertText } from '../../lib/Text/codec'

const codec = Text().codec
if (!codec) {
  throw new Error('Text plugin must expose a codec')
}

describe('Text codec', () => {
  it('round-trips id, role and text', () => {
    const block = create(BlockSchema, {
      id: 'abc-1',
      type: 'core/text',
      role: 'preamble',
      data: { text: 'Hello <strong>world</strong>' }
    })
    const element = transformText(block)
    expect(element.id).toBe('abc-1')
    const back = revertText(element)
    expect(back.id).toBe('abc-1')
    expect(back.type).toBe('core/text')
    expect(back.role).toBe('preamble')
    expect(back.data?.text).toBe('Hello <strong>world</strong>')
  })

  it('assigns an id when the source block has none', () => {
    const element = codec.toElement(
      create(BlockSchema, { type: 'core/text', data: { text: 'x' } })
    )
    expect(element.id).toBeTruthy()
  })

  it('exposes the codec through the plugin definition', () => {
    const block = create(BlockSchema, { id: 'def-2', type: 'core/text', data: { text: 'y' } })
    const element = codec.toElement(block)
    expect(element.id).toBe('def-2')
    expect(codec.fromElement(element).id).toBe('def-2')
  })
})

function textOf(element: TBElement): string {
  return element.children.map((leaf) => 'text' in leaf ? leaf.text : '').join('')
}

function paragraph(text: string): TBElement {
  return transformText(create(BlockSchema, { id: 'p', type: 'core/text', data: { text } }))
}

describe('a line break inside a paragraph', () => {
  it.each([
    ['plain text', 'rad ett\nrad två'],
    ['two marked runs', '<strong>rad ett</strong>\n<em>rad två</em>']
  ])('between %s reads as a break and saves back unchanged', (_runs, text) => {
    const element = paragraph(text)

    expect(textOf(element)).toBe('rad ett\nrad två')
    expect(revertText(element).data?.text).toBe(text)
  })
})
