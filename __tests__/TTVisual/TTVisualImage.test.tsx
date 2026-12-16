// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import type { TBComponentProps, TBElement } from '@ttab/textbit'
import { createEditor, type Descendant } from 'slate'
import { Slate, withReact } from 'slate-react'
import { TTVisualImage } from '../../lib/TTVisual/components/TTVisualImage'

const visual = (properties: Record<string, string>): TBElement => ({
  id: 'v1',
  class: 'block',
  type: 'tt/visual',
  properties,
  children: [{ id: '', type: 'tt/visual/image', class: 'void', children: [{ text: '' }] }]
})

const srcOf = (properties: Record<string, string>, options: Record<string, unknown>) => {
  const rootNode = visual(properties)
  const editor = withReact(createEditor())
  const props: TBComponentProps = {
    editor,
    children: [],
    element: rootNode.children[0] as TBElement,
    rootNode,
    options
  }
  const { container } = render(
    <Slate editor={editor} initialValue={[rootNode] as Descendant[]}>
      <TTVisualImage {...props} />
    </Slate>
  )
  const img = container.querySelector('img')
  if (!img) throw new Error('TTVisualImage rendered no img')
  return img.getAttribute('src')
}

const imageHref = 'https://example.com/media/image/abc.jpg'

describe('TTVisualImage builds its address from the base path when shown', () => {
  it('shows an image through the proxy under the base path', () => {
    expect(srcOf({ href: imageHref }, { baseUrl: '/newsroom' }))
      .toBe('/newsroom/api/images/abc.jpg')
  })

  it('shows a graphic through the graphics proxy', () => {
    const href = 'https://example.com/media/graphic/chart.svg'
    expect(srcOf({ href }, { baseUrl: '/newsroom' })).toBe('/newsroom/api/graphics/chart.svg')
  })

  it('does not double a trailing slash on the base path', () => {
    expect(srcOf({ href: imageHref }, { baseUrl: '/newsroom/' }))
      .toBe('/newsroom/api/images/abc.jpg')
  })

  it('serves a root base path from the app origin, not a protocol-relative host', () => {
    expect(srcOf({ href: imageHref }, { baseUrl: '/' })).toBe('/api/images/abc.jpg')
  })

  it('takes an empty base path as the root, which is not the same as giving none', () => {
    expect(srcOf({ href: imageHref }, { baseUrl: '' })).toBe('/api/images/abc.jpg')
  })

  it('ignores a stale address stored in a collab copy seeded by an older build', () => {
    const properties = { href: imageHref, proxy: '//api/images/abc.jpg' }
    expect(srcOf(properties, { baseUrl: '/newsroom' })).toBe('/newsroom/api/images/abc.jpg')
  })

  it('shows the handed proxy when the host gives no base path', () => {
    const properties = { href: imageHref, proxy: 'https://search.example/preview/abc.jpg' }
    expect(srcOf(properties, {})).toBe('https://search.example/preview/abc.jpg')
  })

  it('falls back to the href with neither a base path nor a proxy', () => {
    expect(srcOf({ href: imageHref }, {})).toBe(imageHref)
  })
})
