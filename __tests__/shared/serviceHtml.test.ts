import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { Text } from 'slate'
import type { TBElement, TBText } from '@ttab/textbit'
import {
  deserializeHtml, htmlToTree, serializeNode, treeToHtml, type TreeNode
} from '../../lib/shared/serialization'
import bundled from './fixtures/serviceHtml.json'

interface Fixture {
  html: string
  tree: TreeNode[]
}

const fixtureDir = process.env.MIRROR_HTML_FIXTURES

function fromDirectory(dir: string): Record<string, Fixture> {
  return Object.fromEntries(readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => [
      file.replace(/\.json$/, ''),
      JSON.parse(readFileSync(join(dir, file), 'utf8')) as Fixture
    ]))
}

const fixtures: Record<string, Fixture> = fixtureDir
  ? fromDirectory(fixtureDir)
  : bundled.cases as Record<string, Fixture>
const source = fixtureDir ?? `elephant-collab ${bundled.commit}`

const linkWithoutId = 'link-without-id'

const cases = Object.entries(fixtures)

function textCodecTree(tree: TreeNode[]): boolean {
  return tree.every((node) => 'text' in node || (
    (['strong', 'em', 'a', 'comment'].includes(node.element)
      || (node.element === 'span' && node.attributes?.class === 'underline'))
    && textCodecTree(node.children)))
}

const textCases = cases.filter(([, { tree }]) => textCodecTree(tree))

interface Run {
  text: string
  marks: string[]
  link?: { href: string, id: unknown }
}

const serviceMarks: Record<string, string> = { strong: 'core/bold', em: 'core/italic' }

function markOf(element: string, attributes: Record<string, string>): string | undefined {
  if (element === 'comment') {
    return 'core/comment'
  }
  if (element === 'span' && attributes.class === 'underline') {
    return 'core/underline'
  }
  return serviceMarks[element]
}

function serviceRuns(nodes: TreeNode[], marks: string[] = [], link?: Run['link']): Run[] {
  if (nodes.length === 0) {
    return [{ text: '', marks, link }]
  }
  return nodes.flatMap((node) => {
    if ('text' in node) {
      return [{ text: node.text, marks, link }]
    }
    const { element, attributes = {}, children } = node
    if (element === 'a') {
      return serviceRuns(children, marks, {
        href: attributes.href,
        id: attributes.id ?? expect.any(String)
      })
    }
    const mark = markOf(element, attributes)
    if (mark) {
      return serviceRuns(children, [...new Set([...marks, mark])].sort(), link)
    }
    throw new Error(`no chrome equivalent for <${element}>`)
  })
}

function chromeRuns(nodes: Array<TBElement | TBText>, link?: Run['link']): Run[] {
  return nodes.flatMap((node) => {
    if (Text.isText(node)) {
      const marks = Object.keys(node).filter((key) => key.startsWith('core/')).sort()
      return [{ text: node.text, marks, link }]
    }
    return chromeRuns(node.children, {
      href: encodeURI(String(node.properties?.url)),
      id: node.id
    })
  })
}

function merged(runs: Run[]): Run[] {
  return runs.reduce<Run[]>((out, run) => {
    const last = out[out.length - 1]
    if (last && last.link === run.link && last.marks.join() === run.marks.join()) {
      out[out.length - 1] = { ...last, text: last.text + run.text }
    } else {
      out.push(run)
    }
    return out
  }, [])
}

function rewritten(html: string): string {
  const element: TBElement = {
    id: 'block',
    type: 'core/text',
    class: 'text',
    children: deserializeHtml(html, 'core/text')
  }
  return treeToHtml(serializeNode(element))
}

describe(`the service's html fixtures (${source})`, () => {
  it('finds fixtures to check, text the text codec writes among them', () => {
    expect(cases.length).toBeGreaterThan(0)
    expect(textCases.length).toBeGreaterThan(0)
  })

  describe.each(cases)('%s', (_, { html, tree }) => {
    it('parses to the fixture tree', () => {
      expect(htmlToTree(html)).toEqual(tree)
    })

    it('serialises the fixture tree to the fixture bytes', () => {
      expect(treeToHtml(tree)).toBe(html)
    })
  })
})

describe('service-written text reads as the service reads it', () => {
  it.each(textCases)('%s', (_, { html, tree }) => {
    expect(merged(chromeRuns(deserializeHtml(html, 'core/text'))))
      .toEqual(merged(serviceRuns(tree)))
  })
})

describe('service-written text is saved back byte for byte', () => {
  it.each(textCases.filter(([name]) => name !== linkWithoutId))('%s', (_, { html }) => {
    expect(rewritten(html)).toBe(html)
  })
})

describe('service-written text is saved back changed where chrome adds to it', () => {
  it('names only fixtures the service ships', () => {
    expect(linkWithoutId in fixtures).toBe(true)
  })

  it(`${linkWithoutId}: gives a link without an id a random one, which the service leaves out`,
    () => {
      expect(rewritten(fixtures[linkWithoutId].html)).toMatch(
        /^<a href="https:\/\/example\.org\/" id="[0-9a-f-]{36}">utan id<\/a>$/
      )
    })
})
