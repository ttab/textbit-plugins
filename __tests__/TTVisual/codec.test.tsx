import { create } from '@bufbuild/protobuf'
import { describe, it, expect } from 'vitest'
import { BlockSchema } from '@ttab/elephant-api/newsdoc'
import { TTVisual } from '../../lib/TTVisual'
import { transformVisual, revertVisual } from '../../lib/TTVisual/codec'

const codec = TTVisual().codec
if (!codec) {
  throw new Error('TTVisual plugin must expose a codec')
}

const visualBlock = create(BlockSchema, {
  id: 'visual-1',
  type: 'tt/visual',
  data: {
    caption: 'A visual caption'
  },
  links: [
    {
      rel: 'self',
      type: 'tt/picture',
      uri: 'http://example.com/media/image/abc',
      url: 'https://example.com/media/image/abc.jpg',
      data: {
        credit: 'John Doe/TT',
        width: '1024',
        height: '768'
      }
    }
  ]
})

describe('TTVisual codec', () => {
  it('round-trips id in both directions', () => {
    const element = transformVisual(visualBlock)
    expect(element.id).toBe('visual-1')
    const back = revertVisual(element)
    expect(back.id).toBe('visual-1')
    expect(back.type).toBe('tt/visual')
  })

  it('assigns an id when the source block has none', () => {
    const element = codec.toElement(create(BlockSchema, {
      ...visualBlock,
      id: ''
    }))
    expect(element.id).toBeTruthy()
  })

  it('round-trips caption, credit, dimensions and link fields', () => {
    const element = transformVisual(visualBlock)
    expect(element.properties?.href).toBe('https://example.com/media/image/abc.jpg')
    expect(element.properties?.credit).toBe('John Doe/TT')

    const back = revertVisual(element)
    expect(back.data.caption).toBe('A visual caption')
    expect(back.links[0].data.credit).toBe('John Doe/TT')
    expect(back.links[0].data.width).toBe('1024')
    expect(back.links[0].data.height).toBe('768')
    expect(back.links[0].rel).toBe('self')
    expect(back.links[0].type).toBe('tt/picture')
    expect(back.links[0].uri).toBe('http://example.com/media/image/abc')
    expect(back.links[0].url).toBe('https://example.com/media/image/abc.jpg')
  })

  it('emits no display address, so no deployment-specific value is seeded', () => {
    expect(transformVisual(visualBlock).properties).not.toHaveProperty('proxy')
  })

  it('round-trips softcrop meta', () => {
    const block = create(BlockSchema, {
      ...visualBlock,
      meta: [
        create(BlockSchema, {
          type: 'core/softcrop',
          data: { crop: '0,0,100,100', focus: '50,50' }
        })
      ]
    })
    const element = transformVisual(block)
    expect(element.properties?.crop).toBe('0,0,100,100')
    expect(element.properties?.focus).toBe('50,50')

    const back = revertVisual(element)
    const softcrop = back.meta.find((b) => b.type === 'core/softcrop')
    expect(softcrop?.data.crop).toBe('0,0,100,100')
    expect(softcrop?.data.focus).toBe('50,50')
  })

  it('exposes the codec through the plugin definition', () => {
    const element = codec.toElement(visualBlock)
    expect(element.id).toBe('visual-1')
    expect(codec.fromElement(element).id).toBe('visual-1')
  })
})
