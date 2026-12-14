import { create } from '@bufbuild/protobuf'
import { describe, it, expect, vi } from 'vitest'
import type { TBElement } from '@ttab/textbit'
import { revertFactbox, transformFactbox } from '../../lib/Factbox/codec'
import { BlockSchema } from '@ttab/elephant-api/newsdoc'
import { sortDocument } from '../utils/sortDocument'
import { errorMatching } from '../../../../testing/errorMatching'

vi.spyOn(globalThis.crypto, 'randomUUID')
  .mockImplementation(() => '00000000-0000-4000-8000-000000000000')

const factboxNewsDoc = create(BlockSchema, {
  title: 'Title',
  type: 'core/factbox',
  content: [
    create(BlockSchema, {
      data: {
        text: 'Body paragraph 1'
      },
      id: 'edd9c35e-6db8-40f2-809c-da439379f01e',
      type: 'core/text'
    }),
    create(BlockSchema, {
      data: {
        text: 'Body paragraph 2'
      },
      id: 'edd9c35e-6db8-40f2-809c-da439379f012',
      type: 'core/text'
    })
  ],
  data: {
    byline: '(TT)'
  },
  id: 'dcab3591-6bf5-48e1-9368-9934506eda55',
  links: [{
    rel: 'source',
    uuid: '863349ac-cd21-485a-9d24-96b0b88a09e5'
  }]
})

const factboxSlate: TBElement = {
  id: 'dcab3591-6bf5-48e1-9368-9934506eda55',
  class: 'block',
  type: 'core/factbox',
  properties: {
    byline: '(TT)',
    original_id: '863349ac-cd21-485a-9d24-96b0b88a09e5',
    links: JSON.stringify(factboxNewsDoc.links)
  },
  children: [
    {
      id: '00000000-0000-4000-8000-000000000000',
      class: 'text',
      type: 'core/factbox/title',
      children: [
        {
          text: 'Title'
        }
      ]
    },
    {
      id: '00000000-0000-4000-8000-000000000000',
      class: 'block',
      type: 'core/factbox/body',
      children: [
        {
          id: 'edd9c35e-6db8-40f2-809c-da439379f01e',
          type: 'core/text',
          properties: {},
          class: 'text',
          children: [
            {
              text: 'Body paragraph 1'
            }
          ]
        },
        {
          id: 'edd9c35e-6db8-40f2-809c-da439379f012',
          type: 'core/text',
          properties: {},
          class: 'text',
          children: [
            {
              text: 'Body paragraph 2'
            }
          ]
        }
      ]
    }
  ]
}


describe('Handles Factbox', () => {
  it('transforms and reverts', () => {
    const transformedToSlate = transformFactbox(factboxNewsDoc)
    expect(sortDocument(transformedToSlate)).toEqual(sortDocument(factboxSlate))

    const revertedToNewsDoc = revertFactbox(transformedToSlate)
    expect(sortDocument(revertedToNewsDoc)).toEqual(sortDocument(factboxNewsDoc))
  })
})

describe('a factbox source link, which the repository rejects unless it is a uuid', () => {
  it('drops an embedded composite id (articleId:embedded:N) on transformFactbox', () => {
    const block = create(BlockSchema, {
      title: 'T',
      type: 'core/factbox',
      links: [{ rel: 'source', uuid: 'dcab3591-6bf5-48e1-9368-9934506eda55:embedded:0' }]
    })

    const slate = transformFactbox(block)
    expect(slate.properties?.original_id).toBeUndefined()
  })

  it('keeps a valid uuid as original_id on transformFactbox', () => {
    const block = create(BlockSchema, {
      title: 'T',
      type: 'core/factbox',
      links: [{ rel: 'source', uuid: '863349ac-cd21-485a-9d24-96b0b88a09e5' }]
    })

    const slate = transformFactbox(block)
    expect(slate.properties?.original_id).toBe('863349ac-cd21-485a-9d24-96b0b88a09e5')
  })

  it('drops the source link on revertFactbox when properties.original_id is a composite id', () => {
    const slate: TBElement = {
      id: 'dcab3591-6bf5-48e1-9368-9934506eda55',
      class: 'block',
      type: 'core/factbox',
      properties: {
        original_id: 'dcab3591-6bf5-48e1-9368-9934506eda55:embedded:2'
      },
      children: [
        {
          id: '00000000-0000-4000-8000-000000000000', class: 'text', type: 'core/factbox/title',
          children: [{ text: 'T' }]
        },
        {
          id: '00000000-0000-4000-8000-000000000000', class: 'block', type: 'core/factbox/body',
          children: []
        }
      ]
    }

    const reverted = revertFactbox(slate)
    expect(reverted.links).toEqual([])
  })

  it('matches composite ids regardless of the prefix length (multi-digit index)', () => {
    const block = create(BlockSchema, {
      title: 'T',
      type: 'core/factbox',
      links: [{ rel: 'source', uuid: 'any-prefix-here:embedded:42' }]
    })

    expect(transformFactbox(block).properties?.original_id).toBeUndefined()
  })

  it('keeps a uuid holding "embedded" anywhere but the :embedded:N suffix', () => {
    const uuid = 'embedded12-cd21-485a-9d24-96b0b88a09e5'
    const block = create(BlockSchema, {
      title: 'T',
      type: 'core/factbox',
      links: [{ rel: 'source', uuid }]
    })

    expect(transformFactbox(block).properties?.original_id).toBe(uuid)
  })

  it('rejects an empty source uuid', () => {
    const block = create(BlockSchema, {
      title: 'T',
      type: 'core/factbox',
      links: [{ rel: 'source', uuid: '' }]
    })

    expect(transformFactbox(block).properties?.original_id).toBeUndefined()
  })
})

describe('factbox content from outside chrome, which its text-only editor cannot render', () => {
  const withImage = create(BlockSchema, {
    id: 'dcab3591-6bf5-48e1-9368-9934506eda55',
    title: 'Title',
    type: 'core/factbox',
    content: [
      create(BlockSchema, {
        id: 'edd9c35e-6db8-40f2-809c-da439379f01e',
        type: 'core/text',
        data: { text: 'Body paragraph' }
      }),
      create(BlockSchema, {
        id: '1e4b0d0a-90a4-4f2e-9a1e-9b7a1c6d5e3f',
        type: 'core/image',
        data: { credit: 'TT', height: '900', width: '1600' },
        links: [{ rel: 'self', type: 'core/image', uuid: 'aa4b0d0a-90a4-4f2e-9a1e-9b7a1c6d5e3f' }]
      })
    ]
  })

  it('opens instead of throwing and costing the reader the whole article view', () => {
    expect(() => transformFactbox(withImage)).not.toThrow()
  })

  it('keeps the unsupported block as an opaque element beside the supported ones', () => {
    const body = (transformFactbox(withImage).children as TBElement[])[1]
    const children = body.children as TBElement[]

    expect(children.map((child) => child.type))
      .toEqual(['core/text', 'x-collab/opaque'])
    expect(children[1].id).toBe('1e4b0d0a-90a4-4f2e-9a1e-9b7a1c6d5e3f')
  })

  it('writes the unsupported block back unchanged', () => {
    const reverted = revertFactbox(transformFactbox(withImage))

    expect(sortDocument(reverted)).toEqual(sortDocument(withImage))
  })

  const withTable = create(BlockSchema, {
    id: 'dcab3591-6bf5-48e1-9368-9934506eda55',
    title: 'Title',
    type: 'core/factbox',
    content: [
      create(BlockSchema, {
        id: 'edd9c35e-6db8-40f2-809c-da439379f01e',
        type: 'core/text',
        data: { text: 'Body paragraph' }
      }),
      create(BlockSchema, {
        id: '2c7f1f6e-3a55-4b1e-8a2d-6f4c9e0b1d77',
        type: 'core/table',
        data: { caption: 'Valresultat' },
        content: [
          create(BlockSchema, {
            id: '3d8a2a7f-4b66-4c2f-9b3e-7a5d0f1c2e88',
            type: 'core/table/row',
            data: { cells: 'AFD|43,8' }
          })
        ]
      })
    ]
  })

  it('carries a schema-permitted table with its nested rows through the round trip', () => {
    const reverted = revertFactbox(transformFactbox(withTable))
    const table = reverted.content[1]

    expect(table.type).toBe('core/table')
    expect(table.data).toEqual({ caption: 'Valresultat' })
    expect(table.content).toHaveLength(1)
    expect(table.content[0].data).toEqual({ cells: 'AFD|43,8' })
    expect(sortDocument(reverted)).toEqual(sortDocument(withTable))
  })

  it('refuses to save a carrier it cannot read back', () => {
    const slate = transformFactbox(withImage)
    const body = (slate.children as TBElement[])[1]
    const opaque = (body.children as TBElement[])[1]
    opaque.properties = { original: 'not json' }

    expect(() => revertFactbox(slate))
      .toThrow(errorMatching(/1e4b0d0a-90a4-4f2e-9a1e-9b7a1c6d5e3f/))
  })
})
