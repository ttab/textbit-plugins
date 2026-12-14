import type { Block } from '@ttab/elephant-api/newsdoc'
import type { TBElement } from '@ttab/textbit'
import { plainText } from '../shared/plainText'
import { toString } from '../shared/toString'
import { parseCarriedLinks } from '../shared/carriedLinks'
import { createBlock } from '../codecKit'

const isChannelLink = (link: Block): boolean => link.rel === 'channel'

export const transformTvListing = (element: Block): TBElement => {
  const { id, data, links } = element
  const properties: Record<string, string> = {}
  const children: TBElement[] = []
  const fields = ['title', 'channel', 'day', 'time', 'end_time']
  const mandatoryFields = new Set(['channel'])

  for (const field of fields) {
    const value = data?.[field]

    if (value) {
      properties[field] = value
      children.push({
        class: 'text',
        type: `tt/tv-listing/${field}`,
        children: [{ text: value }]
      })
    } else if (mandatoryFields.has(field)) {
      children.push({
        class: 'text',
        type: `tt/tv-listing/${field}`,
        children: [{ text: '' }]
      })
    }
  }

  const uri = links?.find(isChannelLink)?.uri

  if (uri) {
    properties.uri = uri
  }

  const elementId = id || crypto.randomUUID()

  // linksOf lets revert tell a paste, which gets a new id, from the listing the self link names
  if (links?.length) {
    properties.links = JSON.stringify(links)
    properties.linksOf = elementId
  }

  return {
    id: elementId,
    class: 'block',
    type: 'tt/tv-listing',
    properties,
    children
  }
}

export function revertTvListing(element: TBElement): Block {
  const { id, children } = element

  const parseChildren = (children as TBElement[]).map((c) => {
    return {
      type: c.type,
      text: plainText(c)
    }
  })

  const channelUri = element.properties?.uri as string | undefined
  const fieldValues: Record<string, unknown> = {
    title: parseChildren.find((c) => c.type === 'tt/tv-listing/title')?.text,
    channel: element.properties?.channel,
    day: parseChildren.find((c) => c.type === 'tt/tv-listing/day')?.text,
    time: parseChildren.find((c) => c.type === 'tt/tv-listing/time')?.text,
    end_time: parseChildren.find((c) => c.type === 'tt/tv-listing/end_time')?.text
  }

  const data: Record<string, string> = {}

  for (const [field, value] of Object.entries(fieldValues)) {
    if (value && typeof value === 'string') {
      data[field] = value
    }
  }

  return createBlock({
    id,
    type: 'tt/tv-listing',
    data,
    links: revertLinks(
      toString(element.properties?.links),
      channelUri,
      element.properties?.linksOf !== id
    )
  })
}

function revertLinks(
  carried: string, channelUri: string | undefined, copied: boolean
): Block['links'] {
  const parsed = parseCarriedLinks(carried)
  const links = copied ? parsed.filter((link) => link.rel !== 'self') : parsed
  const at = links.findIndex(isChannelLink)

  if (links[at]?.uri === channelUri) {
    return links
  }

  const channel = channelUri ? [createBlock({ rel: 'channel', uri: channelUri })] : []
  return at < 0
    ? [...channel, ...links]
    : [...links.slice(0, at), ...channel, ...links.slice(at + 1)]
}
