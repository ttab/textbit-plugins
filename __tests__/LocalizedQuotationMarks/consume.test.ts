import { describe, it, expect } from 'vitest'
import { createEditor, type Editor, type Descendant, type Path, Node } from 'slate'
import { consume } from '../../lib/LocalizedQuotationMarks/lib/consume'

function makeEditor(content: Descendant[], lang = 'en'): Editor & { lang: string } {
  const editor = createEditor() as Editor & { lang: string }
  editor.lang = lang
  editor.children = content
  return editor
}

function textAt(editor: Editor, path: Path): string {
  const node = Node.get(editor, path)
  return 'text' in node ? node.text : ''
}

const quoteInput = { type: 'text/plain', data: '"', source: '' }

type AnyNode = Descendant

function leaf(text: string): AnyNode {
  return { text } as AnyNode
}

function textBlock(children: AnyNode[]): AnyNode {
  return { type: 'core/text', class: 'text', children } as AnyNode
}

function factbox(title: string, body: AnyNode[]): AnyNode {
  return {
    type: 'core/factbox',
    class: 'block',
    children: [
      { type: 'core/factbox/title', class: 'text', children: [leaf(title)] } as AnyNode,
      { type: 'core/factbox/body', class: 'block', children: body } as AnyNode
    ]
  } as AnyNode
}

describe('LocalizedQuotationMarks consume - quote conversion at varying depths', () => {
  it('depth 2: paragraph in an article', async () => {
    const editor = makeEditor([
      textBlock([leaf('a "quote here')])
    ])
    editor.selection = {
      anchor: { path: [0, 0], offset: 13 },
      focus: { path: [0, 0], offset: 13 }
    }

    const result = await consume({ editor, input: quoteInput })

    expect(textAt(editor, [0, 0])).toBe('a “quote here')
    expect(result).toEqual({ type: 'text/plain', data: '”', source: '' })
  })

  it('depth 4: factbox embedded in an article - regression', async () => {
    const editor = makeEditor([
      factbox('Title', [textBlock([leaf('a "quote in factbox')])])
    ])
    editor.selection = {
      anchor: { path: [0, 1, 0, 0], offset: 19 },
      focus: { path: [0, 1, 0, 0], offset: 19 }
    }

    const result = await consume({ editor, input: quoteInput })

    expect(textAt(editor, [0, 1, 0, 0])).toBe('a “quote in factbox')
    expect(result).toEqual({ type: 'text/plain', data: '”', source: '' })
  })

  it('depth 6: hypothetical deeper nesting still resolves siblings correctly', async () => {
    const outerWrapper = {
      type: 'wrapper/outer',
      class: 'block',
      children: [
        {
          type: 'wrapper/inner',
          class: 'block',
          children: [
            factbox('Title', [textBlock([leaf('a "quote deeper still')])])
          ]
        } as AnyNode
      ]
    } as AnyNode

    const editor = makeEditor([outerWrapper])
    editor.selection = {
      anchor: { path: [0, 0, 0, 1, 0, 0], offset: 21 },
      focus: { path: [0, 0, 0, 1, 0, 0], offset: 21 }
    }

    const result = await consume({ editor, input: quoteInput })

    expect(textAt(editor, [0, 0, 0, 1, 0, 0])).toBe('a “quote deeper still')
    expect(result).toEqual({ type: 'text/plain', data: '”', source: '' })
  })
})
