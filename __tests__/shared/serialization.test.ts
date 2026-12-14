import { describe, it, expect } from 'vitest'
import {
  deserializeHtml, deserializeNode, htmlToTree, MARKS, serializeHtml, serializeNode, treeToHtml,
  type TreeNode
} from '../../lib/shared/serialization'
import type { TBElement, TBText } from '@ttab/textbit'
import { Bold, Comment, Italic, Underline } from '../../lib/Leafs'

function paragraph(children: Array<TBElement | TBText>): TBElement {
  return { id: 'x', type: 'core/text', class: 'text', children }
}

describe('serialization round-trip', () => {
  it('bold/italic marks survive text -> slate -> text', () => {
    const input = 'plain <strong>bold</strong> and <em>italic</em>'
    expect(serializeHtml(paragraph(deserializeHtml(input, 'core/text')))).toBe(input)
  })

  it('underline is written as <span class="underline"> and read back as the mark', () => {
    const textNode = paragraph([{ text: 'under', 'core/underline': true } satisfies TBText])
    const html = '<span class="underline">under</span>'
    expect(serializeHtml(textNode)).toBe(html)
    expect(deserializeHtml(html, 'core/text')).toEqual([{ text: 'under', 'core/underline': true }])
  })

  it('a span without the underline class is read as its words alone', () => {
    expect(deserializeHtml('<span class="x">plain</span>', 'core/text')).toEqual([{ text: 'plain' }])
  })

  it('nested bold+italic marks produce combined attributes', () => {
    const children = deserializeHtml('<strong><em>both</em></strong>', 'core/text')
    expect(children[0]).toMatchObject({ text: 'both', 'core/bold': true, 'core/italic': true })
  })

  it('link element round-trips href', () => {
    const input = '<a href="https://example.com" id="link1">click</a>'
    const out = serializeHtml(paragraph(deserializeHtml(input, 'core/text')))
    expect(out).toContain('href="https://example.com"')
    expect(out).toContain('>click<')
  })

  it('writes a link with no address yet as its words, so the repository accepts the text', () => {
    const half: TBElement = {
      id: 'l1',
      class: 'inline',
      type: 'core/link',
      properties: { url: '', title: '', target: '' },
      children: [{ text: 'länk', 'core/bold': true }]
    }
    const out = serializeHtml(paragraph([{ text: 'Se ' }, half, { text: ' här' }]))
    expect(out).toBe('Se <strong>länk</strong> här')
  })

  it('joins the words of a link with no address into the text either side', () => {
    const half: TBElement = {
      id: 'l1',
      class: 'inline',
      type: 'core/link',
      properties: { url: '' },
      children: [{ text: 'länk' }]
    }
    const tree = serializeNode(paragraph([{ text: 'Se ' }, half, { text: ' här' }]))
    expect(tree).toEqual([{ text: 'Se länk här' }])
  })

  it('writes a link with no url property at all as its words, never href="undefined"', () => {
    const bare: TBElement = {
      id: 'l1',
      class: 'inline',
      type: 'core/link',
      properties: {},
      children: [{ text: 'länk' }]
    }
    const node = paragraph([{ text: 'Se ' }, bare, { text: ' här' }])
    expect(serializeHtml(node)).toBe('Se länk här')
    expect(serializeNode(node)).toEqual([{ text: 'Se länk här' }])
  })
})

describe('the element tree', () => {
  const tree: TreeNode[] = [
    { text: 'The moon ' },
    { element: 'strong', children: [{ text: 'is' }] },
    { text: ' made of ' },
    {
      element: 'a', attributes: { href: 'https://example.org/', id: 'l1' },
      children: [{ element: 'em', children: [{ text: 'cheese' }] }]
    },
    { text: ' & "more".' }
  ]
  const html = 'The moon <strong>is</strong> made of '
    + '<a href="https://example.org/" id="l1"><em>cheese</em></a> &amp; &quot;more&quot;.'

  it('is what the html parses to, entities decoded and empty attributes left out', () => {
    expect(htmlToTree(html)).toEqual(tree)
    expect(htmlToTree('')).toEqual([])
    expect(htmlToTree(undefined)).toEqual([])
  })

  it('writes back the same bytes', () => {
    expect(treeToHtml(tree)).toBe(html)
  })

  it('reads into the leaves the html reads into, and serializes back to the tree', () => {
    const leaves = deserializeHtml(tree, 'core/text')
    expect(leaves).toEqual(deserializeHtml(html, 'core/text'))
    expect(serializeNode(paragraph(leaves))).toEqual(tree)
  })

  it('reads a mark with no children as an empty marked leaf', () => {
    expect(deserializeNode({ element: 'strong', children: [] }, {}, 'core/text'))
      .toEqual([{ text: '', 'core/bold': true }])
  })

  it('reads and writes a comment as a mark carrying the attributes the table names', () => {
    const html = 'said <comment id="1234" kind="factcheck">the moon is cheese</comment>.'
    const leaves = deserializeHtml(html, 'core/text')
    expect(leaves).toEqual([
      { text: 'said ' },
      { text: 'the moon is cheese', 'core/comment': { id: '1234', kind: 'factcheck' } },
      { text: '.' }
    ])
    expect(serializeHtml(paragraph(leaves))).toBe(html)
  })

  it('nests marks in one order whatever the html had', () => {
    const leaves = deserializeHtml('<em><strong>x</strong></em>', 'core/text')
    expect(serializeNode(paragraph(leaves))).toEqual([
      { element: 'em', children: [{ element: 'strong', children: [{ text: 'x' }] }] }
    ])
  })
})

describe('the leaf plugins', () => {
  it('name the marks the codec serialises, the comment among them', () => {
    for (const plugin of [Bold(), Italic(), Underline(), Comment()]) {
      expect(Object.keys(MARKS)).toContain(plugin.name)
    }
    expect(Comment()).toMatchObject({ class: 'leaf', name: 'core/comment' })
  })
})
