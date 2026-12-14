import { create } from '@bufbuild/protobuf'
import { describe, it, expect } from 'vitest'
import { BlockSchema } from '@ttab/elephant-api/newsdoc'
import { Image } from '../../lib/Image'
import { transformImage, revertImage } from '../../lib/Image/codec'

const codec = Image().codec
if (!codec) {
  throw new Error('Image plugin must expose a codec')
}

const imageBlock = create(BlockSchema, {
  id: 'img-1',
  type: 'core/image',
  data: {
    text: 'A caption',
    credit: 'Jane Smith',
    width: '800',
    height: '600'
  },
  links: [
    {
      rel: 'image',
      type: 'core/image',
      uri: 'core://image/abc-def-123',
      uuid: 'abc-def-123',
      url: 'https://example.com/image.jpg'
    }
  ]
})

describe('Image codec', () => {
  it('round-trips id in both directions', () => {
    const element = transformImage(imageBlock)
    expect(element.id).toBe('img-1')
    const back = revertImage(element)
    expect(back.id).toBe('img-1')
    expect(back.type).toBe('core/image')
  })

  it('assigns an id when the source block has none', () => {
    const element = codec.toElement(create(BlockSchema, {
      ...imageBlock,
      id: ''
    }))
    expect(element.id).toBeTruthy()
  })

  it('round-trips caption, credit, dimensions and link fields', () => {
    const element = transformImage(imageBlock)
    expect(element.properties?.uri).toBe('core://image/abc-def-123')
    expect(element.properties?.url).toBe('https://example.com/image.jpg')
    expect(element.properties?.src).toBe('https://example.com/image.jpg')
    expect(element.properties?.uploadId).toBe('abc-def-123')

    const back = revertImage(element)
    expect(back.data.text).toBe('A caption')
    expect(back.data.credit).toBe('Jane Smith')
    expect(back.data.width).toBe('800')
    expect(back.data.height).toBe('600')
    expect(back.links[0].uri).toBe('core://image/abc-def-123')
    expect(back.links[0].url).toBe('https://example.com/image.jpg')
    expect(back.links[0].uuid).toBe('abc-def-123')
    expect(back.links[0].rel).toBe('image')
    expect(back.links[0].type).toBe('core/image')
  })

  it('round-trips softcrop meta', () => {
    const block = create(BlockSchema, {
      ...imageBlock,
      meta: [
        create(BlockSchema, {
          type: 'core/softcrop',
          data: { crop: '0,0,100,100', focus: '50,50' }
        })
      ]
    })
    const element = transformImage(block)
    expect(element.properties?.crop).toBe('0,0,100,100')
    expect(element.properties?.focus).toBe('50,50')

    const back = revertImage(element)
    const softcrop = back.meta.find((b) => b.type === 'core/softcrop')
    expect(softcrop?.data.crop).toBe('0,0,100,100')
    expect(softcrop?.data.focus).toBe('50,50')
  })

  it('exposes the codec through the plugin definition', () => {
    const element = codec.toElement(imageBlock)
    expect(element.id).toBe('img-1')
    expect(codec.fromElement(element).id).toBe('img-1')
  })
})
