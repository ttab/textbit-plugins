// @vitest-environment jsdom
import { create } from '@bufbuild/protobuf'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BlockSchema } from '@ttab/elephant-api/newsdoc'
import { Textbit, type TBPluginDefinition } from '@ttab/textbit'
import type { Descendant } from 'slate'
import { Factbox, Opaque, Text, transformFactbox } from '../../lib'

const factboxWithTable = create(BlockSchema, {
  id: '6a0f5f3e-3a52-4c55-9d43-1d1f3c2b9e10',
  type: 'core/factbox',
  title: 'Facts',
  content: [
    create(BlockSchema, {
      id: 'edd9c35e-6db8-40f2-809c-da439379f01e',
      type: 'core/text',
      data: { text: 'Body paragraph' }
    }),
    create(BlockSchema, {
      id: '1e4b0d0a-90a4-4f2e-9a1e-9b7a1c6d5e3f',
      type: 'core/table',
      data: { tbody: '<tr><td>Cell</td></tr>' }
    })
  ]
})

function renderArticle(plugins: TBPluginDefinition[]): HTMLElement {
  const value = [transformFactbox(factboxWithTable)] as Descendant[]
  const { container } = render(
    <Textbit.Root value={value} onChange={() => {}} plugins={plugins}>
      <Textbit.Editable />
    </Textbit.Root>
  )
  return container
}

describe('a factbox block no plugin renders', () => {
  it('shows neither debug text nor the internal element type', () => {
    const container = renderArticle([Text(), Factbox(), Opaque()])

    expect(screen.getByText('Body paragraph')).toBeInTheDocument()
    expect(container.textContent).not.toContain('UNKNOWN OBJECT')
    expect(container.textContent).not.toContain('x-collab/opaque')
    expect(container.querySelector('.textbit-unknown')).toBeNull()
  })

  it('says by default that the block cannot be shown or edited here', () => {
    renderArticle([Text(), Factbox(), Opaque()])

    expect(screen.getByText(
      'This content cannot be shown or edited here.'
    )).toBeInTheDocument()
  })

  it('shows the label it is configured with', () => {
    renderArticle([Text(), Factbox(), Opaque({ label: 'Kan inte visas här' })])

    expect(screen.getByText('Kan inte visas här')).toBeInTheDocument()
  })

  it('takes no edits, since the block is carried rather than modelled', () => {
    const container = renderArticle([Text(), Factbox(), Opaque()])
    const placeholder = container.querySelector('[data-id="1e4b0d0a-90a4-4f2e-9a1e-9b7a1c6d5e3f"]')

    expect(placeholder).not.toBeNull()
    expect(placeholder?.querySelector('[contenteditable="false"]')).not.toBeNull()
  })
})
