// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import type { TBElement } from '@ttab/textbit'
import { createEditor, type Descendant, type Element } from 'slate'
import { Slate, withReact } from 'slate-react'
import { useRootProperties } from '../../lib/components/useRootProperties'

const block = (id: string, href: string): TBElement => ({
  id,
  class: 'block',
  type: 'tt/visual',
  properties: { href },
  children: [{ text: '' }]
})

const Probe = ({ rootNode }: { rootNode: Element | undefined }) => {
  const properties = useRootProperties(rootNode)
  return <output>{JSON.stringify(properties)}</output>
}

function propertiesFor(document: TBElement[], rootNode: Element | undefined): string | null {
  const { container } = render(
    <Slate editor={withReact(createEditor())} initialValue={document as Descendant[]}>
      <Probe rootNode={rootNode} />
    </Slate>
  )

  return container.querySelector('output')?.textContent ?? null
}

describe('useRootProperties falls back to the node it was handed', () => {
  it('keeps each block its own properties when two roots share an id', () => {
    const first = block('shared', 'first.jpg')
    const second = block('shared', 'second.jpg')

    expect(propertiesFor([first, second], second)).toBe('{"href":"second.jpg"}')
  })

  it('reads the handed node when the root has an empty id to look up', () => {
    const stale = block('', 'stale.jpg')

    expect(propertiesFor([block('', 'current.jpg')], stale)).toBe('{"href":"stale.jpg"}')
  })

  it('reads no properties when there is no root node', () => {
    expect(propertiesFor([block('a', 'a.jpg')], undefined)).toBe('{}')
  })
})
