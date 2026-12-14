import { create, toJson } from '@bufbuild/protobuf'
import { describe, it, expect } from 'vitest'
import { BlockSchema } from '@ttab/elephant-api/newsdoc'
import type { TBElement } from '@ttab/textbit'
import { Factbox } from '../../lib/Factbox'
import { transformFactbox, revertFactbox } from '../../lib/Factbox/codec'

const codec = Factbox().codec
if (!codec) {
  throw new Error('Factbox plugin must expose a codec')
}

const factboxBlock = create(BlockSchema, {
  id: 'factbox-1',
  type: 'core/factbox',
  title: 'Fact title',
  data: {
    byline: '(TT)'
  },
  links: [{
    rel: 'source',
    uuid: '863349ac-cd21-485a-9d24-96b0b88a09e5'
  }],
  content: [
    create(BlockSchema, {
      id: 'child-text-1',
      type: 'core/text',
      data: { text: 'Body paragraph' }
    }),
    create(BlockSchema, {
      id: 'child-list-1',
      type: 'core/unordered-list',
      content: [
        create(BlockSchema, {
          id: 'item-1',
          type: 'core/text',
          data: { text: 'First item' }
        })
      ]
    })
  ]
})

const TOPIC_LINK = create(BlockSchema, {
  rel: 'subject',
  type: 'core/topic',
  title: 'Väder',
  uuid: '4c5d6e7f-8091-4a2b-9c3d-4e5f6a7b8c9d'
})
const SOURCE_LINK = create(BlockSchema, {
  rel: 'source',
  type: 'core/factbox',
  title: 'Faktakälla',
  uri: 'core://factbox/863349ac-cd21-485a-9d24-96b0b88a09e5',
  uuid: '863349ac-cd21-485a-9d24-96b0b88a09e5'
})
const AUTHOR_LINK = create(BlockSchema, {
  rel: 'author',
  type: 'core/author',
  uuid: '5d6e7f80-91a2-4b3c-8d4e-5f6a7b8c9d0e'
})
const OTHER_SOURCE = '6e7f8091-a2b3-4c4d-9e5f-6a7b8c9d0e1f'

function bodyOf(element: TBElement): TBElement[] {
  const body = (element.children as TBElement[])
    .find((child) => child.type === 'core/factbox/body')
  return (body?.children ?? []) as TBElement[]
}

describe('Factbox codec', () => {
  it('writes back html for a carried image whose caption the mirror module left as a tree', () => {
    const element = transformFactbox(create(BlockSchema, {
      ...factboxBlock,
      content: [create(BlockSchema, { id: 'img-1', type: 'core/image', uri: 'core://image/1' })]
    }))
    const carrier = bodyOf(element).find((child) => child.type === 'x-collab/opaque')
    carrier!.properties = {
      original: JSON.stringify({
        id: 'img-1',
        type: 'core/image',
        uri: 'core://image/1',
        data: { html_caption: [{ element: 'strong', children: [{ text: 'Bild' }] }] }
      })
    }

    const image = revertFactbox(element).content.find((block) => block.id === 'img-1')

    expect(image?.data.html_caption).toBe('<strong>Bild</strong>')
  })

  it('round-trips id, title and byline in both directions', () => {
    const element = transformFactbox(factboxBlock)
    expect(element.id).toBe('factbox-1')
    const back = revertFactbox(element)
    expect(back.id).toBe('factbox-1')
    expect(back.type).toBe('core/factbox')
    expect(back.title).toBe('Fact title')
    expect(back.data.byline).toBe('(TT)')
    expect(back.links[0]?.uuid).toBe('863349ac-cd21-485a-9d24-96b0b88a09e5')
  })

  it('keeps every word of a title split by bold and italic marks', () => {
    const element = transformFactbox(factboxBlock)
    const title = (element.children as TBElement[])
      .find((child) => child.type === 'core/factbox/title')
    if (!title) {
      throw new Error('Factbox element must have a title child')
    }
    title.children = [
      { text: 'Fact ' },
      { text: 'bold', 'core/bold': true },
      { text: ' and ' },
      { text: 'slanted', 'core/italic': true }
    ]

    expect(revertFactbox(element).title).toBe('Fact bold and slanted')
  })

  it('keeps every word of a title split by a link, also when the link opens it', () => {
    const element = transformFactbox(factboxBlock)
    const title = (element.children as TBElement[])
      .find((child) => child.type === 'core/factbox/title')
    if (!title) {
      throw new Error('Factbox element must have a title child')
    }
    title.children = [
      { text: '' },
      {
        id: 'link-1',
        class: 'inline',
        type: 'core/link',
        properties: { url: 'https://example.com' },
        children: [{ text: 'Linked' }]
      },
      { text: ' title' }
    ]

    expect(revertFactbox(element).title).toBe('Linked title')
  })

  it('takes the link with rel source as the original, whatever its position', () => {
    const element = transformFactbox(create(BlockSchema, {
      ...factboxBlock,
      links: [TOPIC_LINK, SOURCE_LINK]
    }))
    expect(element.properties?.original_id).toBe(SOURCE_LINK.uuid)
  })

  it('writes every link back unchanged, in order and with all its fields', () => {
    const links = [TOPIC_LINK, SOURCE_LINK, AUTHOR_LINK]
    const back = revertFactbox(transformFactbox(create(BlockSchema, { ...factboxBlock, links })))
    expect(back.links).toEqual(links.map((link) => create(BlockSchema, link)))
  })

  it('has no original when no link has rel source, and still keeps the other links', () => {
    const element = transformFactbox(create(BlockSchema, {
      ...factboxBlock,
      links: [TOPIC_LINK]
    }))
    expect(element.properties?.original_id).toBeUndefined()
    expect(revertFactbox(element).links).toEqual([create(BlockSchema, TOPIC_LINK)])
  })

  it('a changed original replaces the source link in place and keeps the others', () => {
    const element = transformFactbox(create(BlockSchema, {
      ...factboxBlock,
      links: [TOPIC_LINK, SOURCE_LINK, AUTHOR_LINK]
    }))
    const changed = {
      ...element,
      properties: { ...element.properties, original_id: OTHER_SOURCE }
    }
    expect(revertFactbox(changed).links).toEqual([
      create(BlockSchema, TOPIC_LINK),
      create(BlockSchema, { rel: 'source', uuid: OTHER_SOURCE }),
      create(BlockSchema, AUTHOR_LINK)
    ])
  })

  it('an original set on a factbox without a source link adds one first', () => {
    const element = transformFactbox(create(BlockSchema, { ...factboxBlock, links: [TOPIC_LINK] }))
    const changed = {
      ...element,
      properties: { ...element.properties, original_id: OTHER_SOURCE }
    }
    expect(revertFactbox(changed).links).toEqual([
      create(BlockSchema, { rel: 'source', uuid: OTHER_SOURCE }),
      create(BlockSchema, TOPIC_LINK)
    ])
  })

  it('drops a carried source link whose uuid is an embedded composite, keeping the others',
    () => {
      const back = revertFactbox(transformFactbox(create(BlockSchema, {
        ...factboxBlock,
        links: [create(BlockSchema, { rel: 'source', uuid: 'factbox-1:embedded:0' }), TOPIC_LINK]
      })))
      expect(back.links).toEqual([create(BlockSchema, TOPIC_LINK)])
    })

  it('writes back only a source link when the carried links cannot be read', () => {
    const element = transformFactbox(create(BlockSchema, {
      ...factboxBlock,
      links: [TOPIC_LINK, SOURCE_LINK]
    }))
    const garbled = { ...element, properties: { ...element.properties, links: '{not json' } }
    expect(revertFactbox(garbled).links).toEqual([
      create(BlockSchema, { rel: 'source', uuid: SOURCE_LINK.uuid })
    ])
  })

  it.each([
    ['null', 'null'],
    ['a number', '7'],
    ['a string', '"core://topic/x"'],
    ['an array', '[{"rel":"subject"}]'],
    ['a link whose rel is a number', '{"rel":5}'],
    ['a link whose data holds a number', '{"rel":"x","data":{"a":1}}'],
    ['a link whose links is a number', '{"rel":"x","links":5}'],
    ['a link whose links holds null', '{"rel":"x","links":[null]}'],
    ['a link whose content is a string', '{"rel":"x","content":"s"}'],
    ['a link whose meta holds a bad link', '{"rel":"x","meta":[{"uri":7}]}'],
    ['a link with a key a block does not have', '{"rel":"x","foo":"bar"}'],
    ['an empty object', '{}'],
    ['a link whose fields are all null', '{"rel":null,"uri":null}'],
    ['a link whose fields are all empty', '{"rel":"","data":{},"links":[]}']
  ])('drops a carried link that is %s and keeps the others', (_, entry) => {
    const element = transformFactbox(create(BlockSchema, {
      ...factboxBlock,
      links: [TOPIC_LINK, SOURCE_LINK]
    }))
    const kept = JSON.stringify([TOPIC_LINK, SOURCE_LINK]).slice(1, -1)
    const back = revertFactbox({
      ...element,
      properties: { ...element.properties, links: `[${entry},${kept}]` }
    })
    expect(back.links).toEqual([create(BlockSchema, TOPIC_LINK), create(BlockSchema, SOURCE_LINK)])
  })

  it('fills the fields of a carried link that names its message type but lacks them', () => {
    const element = transformFactbox(create(BlockSchema, { ...factboxBlock, links: [] }))
    const typed = '[{"$typeName":"newsdoc.Block","rel":"subject",'
      + '"links":[{"$typeName":"newsdoc.Block","rel":"y"}]}]'
    const back = revertFactbox({
      ...element,
      properties: { ...element.properties, links: typed }
    })
    expect(back.links).toEqual([create(BlockSchema, { rel: 'subject', links: [{ rel: 'y' }] })])
    expect(() => toJson(BlockSchema, back)).not.toThrow()
  })

  it('keeps a link whose meta holds a blank block through a round trip', () => {
    const subject = create(BlockSchema, { ...TOPIC_LINK, meta: [create(BlockSchema)] })
    const element = transformFactbox(create(BlockSchema, {
      ...factboxBlock,
      links: [subject, SOURCE_LINK]
    }))
    expect(revertFactbox(element).links).toEqual([subject, create(BlockSchema, SOURCE_LINK)])
  })

  it('keeps a carried link whose other fields are null', () => {
    const element = transformFactbox(create(BlockSchema, { ...factboxBlock, links: [] }))
    const back = revertFactbox({
      ...element,
      properties: { ...element.properties, links: '[{"rel":"subject","uri":null,"links":null}]' }
    })
    expect(back.links).toEqual([create(BlockSchema, { rel: 'subject' })])
  })

  it('keeps a carried data value whose key is $typeName', () => {
    const element = transformFactbox(create(BlockSchema, { ...factboxBlock, links: [] }))
    const back = revertFactbox({
      ...element,
      properties: { ...element.properties, links: '[{"rel":"x","data":{"$typeName":"v"}}]' }
    })
    expect(back.links).toEqual([create(BlockSchema, { rel: 'x', data: { $typeName: 'v' } })])
  })

  it('assigns an id when the source block has none', () => {
    const element = codec.toElement(create(BlockSchema, {
      ...factboxBlock,
      id: ''
    }))
    expect(element.id).toBeTruthy()
  })

  it('round-trips nested text content with id and text intact', () => {
    const element = transformFactbox(factboxBlock)
    const textChild = bodyOf(element).find((child) => child.type === 'core/text')
    expect(textChild?.id).toBe('child-text-1')
    expect(textChild?.children).toEqual([{ text: 'Body paragraph' }])

    const back = revertFactbox(element)
    const textBlock = back.content.find((block) => block.type === 'core/text')
    expect(textBlock?.id).toBe('child-text-1')
    expect(textBlock?.data.text).toBe('Body paragraph')
  })

  it('round-trips nested list content', () => {
    const element = transformFactbox(factboxBlock)
    const listChild = bodyOf(element).find((child) => child.type === 'core/unordered-list')
    expect(listChild?.id).toBe('child-list-1')

    const back = revertFactbox(element)
    const listBlock = back.content.find((block) => block.type === 'core/unordered-list')
    expect(listBlock?.id).toBe('child-list-1')
    expect(listBlock?.content[0]?.id).toBe('item-1')
    expect(listBlock?.content[0]?.data.text).toBe('First item')
  })

  it('escapes & and < in a list item inside the factbox body', () => {
    const element = transformFactbox(factboxBlock)
    const listChild = bodyOf(element).find((child) => child.type === 'core/unordered-list')
    const [item] = (listChild?.children ?? []) as TBElement[]
    item.children = [{ text: 'H&M < C&A' }]

    const listBlock = revertFactbox(element).content
      .find((block) => block.type === 'core/unordered-list')
    expect(listBlock?.content[0]?.data.text).toBe('H&amp;M &lt; C&amp;A')
  })

  it('exposes the codec through the plugin definition', () => {
    const element = codec.toElement(factboxBlock)
    expect(element.id).toBe('factbox-1')
    expect(codec.fromElement(element).id).toBe('factbox-1')
  })
})
