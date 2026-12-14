import { describe, it, expect } from 'vitest'
import { Image } from '../../lib/Image'
import { TTVisual } from '../../lib/TTVisual'

describe('a caption and a byline take no inlines', () => {
  it.each([
    ['core/image', Image()],
    ['tt/visual', TTVisual()]
  ])('%s refuses inlines in its caption and byline and nowhere else', (_, plugin) => {
    const children = plugin.componentEntry?.children ?? []

    expect(children.map((child) => [child.type, child.constraints?.allowInlines])).toEqual([
      ['image', undefined],
      ['text', false],
      ['byline', false]
    ])
  })
})
