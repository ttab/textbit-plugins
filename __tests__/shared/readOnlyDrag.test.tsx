// @vitest-environment jsdom
import { create } from '@bufbuild/protobuf'
import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { BlockSchema } from '@ttab/elephant-api/newsdoc'
import { Textbit } from '@ttab/textbit'
import type * as TextbitModule from '@ttab/textbit'

vi.mock('@ttab/textbit', async (importOriginal) => {
  const textbit = await importOriginal<typeof TextbitModule>()
  return {
    ...textbit,
    useTextbit: () => ({ ...textbit.useTextbit(), readOnly: false })
  }
})
import type { Descendant } from 'slate'
import {
  Factbox,
  Image,
  PrintText,
  TTVisual,
  TVListing,
  Text,
  transformFactbox,
  transformImage,
  transformPrintText,
  transformTvListing,
  transformVisual
} from '../../lib'

const IMAGE = '0d2cba81-4e5f-46a8-9b3c-7d8e9f0a1b2c'
const FACTBOX = '6a0f5f3e-3a52-4c55-9d43-1d1f3c2b9e10'
const VISUAL = '9c8b7a60-5d4e-4f3a-8b2c-1d0e9f8a7b6c'
const PRINT_TEXT = '2b3c4d5e-6f70-4a81-9c92-0d1e2f3a4b02'
const TV_LISTING = '2b3c4d5e-6f70-4a81-9c92-0d1e2f3a4b03'

const value = [
  transformImage(create(BlockSchema, {
    id: IMAGE,
    type: 'core/image',
    data: { text: 'Bildtext', credit: 'TT', width: '100', height: '100' },
    links: [{
      rel: 'self',
      type: 'tt/picture',
      uri: `core://image/${IMAGE}`,
      url: 'https://example.com/media/image.jpg'
    }]
  })),
  transformFactbox(create(BlockSchema, {
    id: FACTBOX,
    type: 'core/factbox',
    title: 'Fakta',
    content: [create(BlockSchema, { id: crypto.randomUUID(), type: 'core/text', data: { text: 'Ett' } })]
  })),
  transformVisual(create(BlockSchema, {
    id: VISUAL,
    type: 'tt/visual',
    data: { caption: 'Bild' },
    links: [{
      rel: 'self',
      type: 'tt/picture',
      uri: `core://image/${VISUAL}`,
      url: 'https://example.com/media/image/visual.jpg',
      data: { credit: 'TT', width: '100', height: '100' }
    }]
  })),
  transformPrintText(create(BlockSchema, {
    id: PRINT_TEXT,
    type: 'tt/print-text',
    role: 'heading-1',
    data: { text: 'Rubrik' }
  })),
  transformTvListing(create(BlockSchema, {
    id: TV_LISTING,
    type: 'tt/tv-listing',
    data: { title: 'Rapport', channel: 'SVT1', time: '19.30' }
  }))
] as Descendant[]

const blocks = [
  ['an image', IMAGE],
  ['a factbox', FACTBOX],
  ['a tt/visual', VISUAL],
  ['a print text', PRINT_TEXT],
  ['a TV listing', TV_LISTING]
] as const

function renderEditor(readOnly: boolean): HTMLElement {
  const { container } = render(
    <Textbit.Root
      value={value}
      onChange={() => {}}
      readOnly={readOnly}
      plugins={[Text(), Image(), Factbox(), TTVisual(), PrintText(), TVListing()]}
    >
      <Textbit.Editable />
    </Textbit.Root>
  )
  return container
}

function draggablesIn(container: HTMLElement, id: string): Element[] {
  const block = container.querySelector(`[data-id="${id}"]`)
  if (!block) {
    throw new Error(`the editor rendered no block '${id}'`)
  }
  return Array.from(block.querySelectorAll('[draggable="true"]'))
}

describe('a plugin block starts no native drag in a read-only editor, reading readOnly from '
  + 'slate since the built package bundles its own Textbit context', () => {
  it.each(blocks)('%s has nothing draggable when read-only, so its text can be selected',
    (_, id) => {
      expect(draggablesIn(renderEditor(true), id)).toEqual([])
    })

  it.each(blocks)('%s can still be dragged when the editor is writable', (_, id) => {
    expect(draggablesIn(renderEditor(false), id)).not.toEqual([])
  })
})
