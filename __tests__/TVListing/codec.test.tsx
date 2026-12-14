import { create, toJson } from '@bufbuild/protobuf'
import { describe, it, expect } from 'vitest'
import { BlockSchema } from '@ttab/elephant-api/newsdoc'
import type { TBElement } from '@ttab/textbit'
import { TVListing } from '../../lib/TVListing'
import { transformTvListing, revertTvListing } from '../../lib/TVListing/codec'

const codec = TVListing().codec
if (!codec) {
  throw new Error('TVListing plugin must expose a codec')
}

describe('TVListing codec', () => {
  it('round-trips id, fields and channel link in both directions', () => {
    const block = create(BlockSchema, {
      id: 'tv-1',
      type: 'tt/tv-listing',
      data: {
        title: 'News at nine',
        channel: 'TV4',
        day: 'monday',
        time: '21:00',
        end_time: '22:00'
      },
      links: [{ rel: 'channel', uri: 'tt://channel/tv4' }]
    })

    const element = transformTvListing(block)
    expect(element.id).toBe('tv-1')
    expect(element.type).toBe('tt/tv-listing')
    expect(element.properties).toMatchObject({
      title: 'News at nine',
      channel: 'TV4',
      day: 'monday',
      time: '21:00',
      end_time: '22:00',
      uri: 'tt://channel/tv4'
    })
    expect(element.children).toMatchObject([
      { type: 'tt/tv-listing/title', children: [{ text: 'News at nine' }] },
      { type: 'tt/tv-listing/channel', children: [{ text: 'TV4' }] },
      { type: 'tt/tv-listing/day', children: [{ text: 'monday' }] },
      { type: 'tt/tv-listing/time', children: [{ text: '21:00' }] },
      { type: 'tt/tv-listing/end_time', children: [{ text: '22:00' }] }
    ])

    const back = revertTvListing(element)
    expect(back.id).toBe('tv-1')
    expect(back.type).toBe('tt/tv-listing')
    expect(back.data).toEqual({
      title: 'News at nine',
      channel: 'TV4',
      day: 'monday',
      time: '21:00',
      end_time: '22:00'
    })
    expect(back.links).toMatchObject([{ rel: 'channel', uri: 'tt://channel/tv4' }])
  })

  it('keeps the mandatory channel field as an empty child when data is missing', () => {
    const element = transformTvListing(create(BlockSchema, {
      id: 'tv-2',
      type: 'tt/tv-listing',
      data: { title: 'Untimed show' }
    }))
    expect(element.children).toMatchObject([
      { type: 'tt/tv-listing/title', children: [{ text: 'Untimed show' }] },
      { type: 'tt/tv-listing/channel', children: [{ text: '' }] }
    ])

    const back = revertTvListing(element)
    expect(back.data).toEqual({ title: 'Untimed show' })
    expect(back.links).toEqual([])
  })

  it('keeps a self link on a listing that has no channel link', () => {
    const block = create(BlockSchema, {
      id: 'tv-4',
      type: 'tt/tv-listing',
      data: { title: 'Rapport', channel: 'SVT2', time: '19:30' },
      links: [{ rel: 'self', uri: 'tt://tv-listing/6f7666fb-c805-408f-961f-b48a4a96f599' }]
    })

    expect(revertTvListing(transformTvListing(block))).toEqual(block)
  })

  it('keeps the channel link as it was, in its place among the other links', () => {
    const block = create(BlockSchema, {
      id: 'tv-5',
      type: 'tt/tv-listing',
      data: { channel: 'SVT1' },
      links: [
        { rel: 'self', uri: 'tt://tv-listing/1' },
        { rel: 'channel', uri: 'tt://channel/svt1', title: 'SVT1' }
      ]
    })

    expect(revertTvListing(transformTvListing(block))).toEqual(block)
  })

  it('rewrites only the channel link when the channel changes', () => {
    const element = transformTvListing(create(BlockSchema, {
      id: 'tv-6',
      type: 'tt/tv-listing',
      data: { channel: 'SVT1' },
      links: [
        { rel: 'channel', uri: 'tt://channel/svt1', title: 'SVT1' },
        { rel: 'self', uri: 'tt://tv-listing/1' }
      ]
    }))

    const back = revertTvListing({
      ...element,
      properties: { ...element.properties, channel: 'TV4', uri: 'tt://channel/tv4' }
    })

    expect(back.links).toEqual([
      create(BlockSchema, { rel: 'channel', uri: 'tt://channel/tv4' }),
      create(BlockSchema, { rel: 'self', uri: 'tt://tv-listing/1' })
    ])
  })

  it('keeps a second channel link that the element does not model', () => {
    const block = create(BlockSchema, {
      id: 'tv-8',
      type: 'tt/tv-listing',
      data: { channel: 'SVT1' },
      links: [
        { rel: 'channel', uri: 'tt://channel/svt1' },
        { rel: 'channel', uri: 'tt://channel/svt2' }
      ]
    })

    expect(revertTvListing(transformTvListing(block))).toEqual(block)
  })

  it('drops the self link from a copy that was given a new id, and keeps the rest', () => {
    const element = transformTvListing(create(BlockSchema, {
      id: 'tv-10',
      type: 'tt/tv-listing',
      data: { channel: 'SVT1' },
      links: [
        { rel: 'self', uri: 'tt://tv-listing/tv-10' },
        { rel: 'channel', uri: 'tt://channel/svt1', title: 'SVT1' }
      ]
    }))

    const back = revertTvListing({ ...element, id: 'tv-11' })

    expect(back.id).toBe('tv-11')
    expect(back.links).toEqual([
      create(BlockSchema, { rel: 'channel', uri: 'tt://channel/svt1', title: 'SVT1' })
    ])
  })

  it.each([
    ['malformed JSON', '[{'],
    ['JSON that is not an array', '{"rel":"self"}']
  ])('falls back to the channel link when the carried links are %s', (_, carried) => {
    const element = transformTvListing(create(BlockSchema, {
      id: 'tv-9',
      type: 'tt/tv-listing',
      data: { channel: 'SVT1' },
      links: [{ rel: 'channel', uri: 'tt://channel/svt1' }]
    }))

    const back = revertTvListing({
      ...element,
      properties: { ...element.properties, links: carried }
    })

    expect(back.links).toEqual([create(BlockSchema, { rel: 'channel', uri: 'tt://channel/svt1' })])
  })

  it.each([
    ['null', 'null'],
    ['a number', '7'],
    ['a string', '"tt://channel/tv4"'],
    ['an array', '[{"rel":"channel","uri":"tt://channel/tv4"}]'],
    ['a link whose rel is a number', '{"rel":5}'],
    ['a link whose data holds a number', '{"rel":"x","data":{"a":1}}'],
    ['a link whose data is a string', '{"rel":"x","data":"s"}'],
    ['a link whose links is a number', '{"rel":"x","links":5}'],
    ['a link whose links is a string', '{"rel":"x","links":"s"}'],
    ['a link whose links holds null', '{"rel":"x","links":[null]}'],
    ['a link whose content is a number', '{"rel":"x","content":5}'],
    ['a link whose meta holds a bad link', '{"rel":"x","meta":[{"uri":7}]}'],
    ['a link with a key a block does not have', '{"rel":"x","foo":"bar"}'],
    [
      'a link holding a link with a key a block does not have',
      '{"rel":"x","links":[{"foo":"bar"}]}'
    ]
  ])('drops a carried link that is %s and keeps the others', (_, entry) => {
    const element = transformTvListing(create(BlockSchema, {
      id: 'tv-12',
      type: 'tt/tv-listing',
      data: { channel: 'SVT1' },
      links: [{ rel: 'channel', uri: 'tt://channel/svt1' }]
    }))

    const self = '{"rel":"self","uri":"tt://tv-listing/12"}'
    const back = revertTvListing({
      ...element,
      properties: { ...element.properties, links: `[${entry},${self}]` }
    })

    expect(back.links).toEqual([
      create(BlockSchema, { rel: 'channel', uri: 'tt://channel/svt1' }),
      create(BlockSchema, { rel: 'self', uri: 'tt://tv-listing/12' })
    ])
  })

  it('keeps a carried link with well-formed data and nested links', () => {
    const element = transformTvListing(create(BlockSchema, {
      id: 'tv-13',
      type: 'tt/tv-listing',
      data: { channel: 'SVT1' },
      links: [
        { rel: 'channel', uri: 'tt://channel/svt1' },
        { rel: 'x', uri: 'tt://x', data: { a: 'b' }, links: [{ rel: 'y', uri: 'tt://y' }] }
      ]
    }))

    const back = revertTvListing(element)

    expect(back.links).toEqual([
      create(BlockSchema, { rel: 'channel', uri: 'tt://channel/svt1' }),
      create(BlockSchema, {
        rel: 'x', uri: 'tt://x', data: { a: 'b' }, links: [{ rel: 'y', uri: 'tt://y' }]
      })
    ])
  })

  it('fills the fields of a carried link that names its message type but lacks them', () => {
    const element = transformTvListing(create(BlockSchema, {
      id: 'tv-14',
      type: 'tt/tv-listing',
      data: { channel: 'SVT1' },
      links: [{ rel: 'channel', uri: 'tt://channel/svt1' }]
    }))

    const typed = '{"$typeName":"newsdoc.Block","rel":"x",'
      + '"links":[{"$typeName":"newsdoc.Block","rel":"y"}]}'
    const channel = '{"rel":"channel","uri":"tt://channel/svt1"}'
    const back = revertTvListing({
      ...element,
      properties: { ...element.properties, links: `[${channel},${typed}]` }
    })

    expect(back.links).toEqual([
      create(BlockSchema, { rel: 'channel', uri: 'tt://channel/svt1' }),
      create(BlockSchema, { rel: 'x', links: [{ rel: 'y' }] })
    ])
    expect(() => toJson(BlockSchema, back)).not.toThrow()
  })

  it('drops a blank carried link and keeps the channel link', () => {
    const element = transformTvListing(create(BlockSchema, {
      id: 'tv-15',
      type: 'tt/tv-listing',
      data: { channel: 'SVT1' },
      links: [{ rel: 'channel', uri: 'tt://channel/svt1' }]
    }))

    const channel = '{"rel":"channel","uri":"tt://channel/svt1"}'
    const back = revertTvListing({
      ...element,
      properties: { ...element.properties, links: `[{},${channel}]` }
    })

    expect(back.links).toEqual([create(BlockSchema, { rel: 'channel', uri: 'tt://channel/svt1' })])
  })

  it('keeps a data key named $typeName on a carried link', () => {
    const element = transformTvListing(create(BlockSchema, {
      id: 'tv-16',
      type: 'tt/tv-listing',
      data: { channel: 'SVT1' },
      links: [{ rel: 'channel', uri: 'tt://channel/svt1' }]
    }))

    const channel = '{"rel":"channel","uri":"tt://channel/svt1"}'
    const back = revertTvListing({
      ...element,
      properties: {
        ...element.properties,
        links: `[${channel},{"rel":"x","data":{"$typeName":"v"}}]`
      }
    })

    expect(back.links).toEqual([
      create(BlockSchema, { rel: 'channel', uri: 'tt://channel/svt1' }),
      create(BlockSchema, { rel: 'x', data: { $typeName: 'v' } })
    ])
  })

  it('drops role, meta, title, uri, uuid and any data key it does not model', () => {
    const back = revertTvListing(transformTvListing(create(BlockSchema, {
      id: 'tv-7',
      uuid: '0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e',
      uri: 'tt://tv-listing/7',
      type: 'tt/tv-listing',
      title: 'Kvällens program',
      role: 'highlight',
      data: { channel: 'SVT1', episode: '4' },
      meta: [{ type: 'tt/note', data: { text: 'x' } }]
    })))

    expect(back).toEqual(
      create(BlockSchema, { id: 'tv-7', type: 'tt/tv-listing', data: { channel: 'SVT1' } })
    )
  })

  it('keeps every word of a title and a time split by bold and italic marks', () => {
    const element = transformTvListing(create(BlockSchema, {
      id: 'tv-10',
      type: 'tt/tv-listing',
      data: { title: 'placeholder', channel: 'SVT1', time: '20:00' }
    }))
    const children = element.children as TBElement[]
    const title = children.find((child) => child.type === 'tt/tv-listing/title')
    const time = children.find((child) => child.type === 'tt/tv-listing/time')
    if (!title || !time) {
      throw new Error('TV listing element must have a title and a time child')
    }
    title.children = [
      { text: 'News ' },
      { text: 'at', 'core/bold': true },
      { text: ' nine', 'core/italic': true }
    ]
    time.children = [{ text: '20:' }, { text: '00', 'core/bold': true }]

    expect(revertTvListing(element).data).toEqual({
      title: 'News at nine',
      channel: 'SVT1',
      time: '20:00'
    })
  })

  it('assigns an id when the source block has none', () => {
    const element = codec.toElement(
      create(BlockSchema, { type: 'tt/tv-listing', data: { channel: 'SVT1', time: '20:00' } })
    )
    expect(element.id).toBeTruthy()
  })

  it('exposes the codec through the plugin definition', () => {
    const block = create(BlockSchema, {
      id: 'tv-3',
      type: 'tt/tv-listing',
      data: { channel: 'SVT2', time: '19:30' }
    })
    const element = codec.toElement(block)
    expect(element.id).toBe('tv-3')
    expect(codec.fromElement(element).id).toBe('tv-3')
  })
})
