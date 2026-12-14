import type { Block } from '@ttab/elephant-api/newsdoc'
import type { TBElement } from '@ttab/textbit'
import { toString } from '../shared/toString'
import { transformSoftcrop, revertSoftcrop } from '../shared/softcrop'
import { serializeText, deserializeText } from '../shared/serialization'
import { createBlock } from '../codecKit'

export const transformVisual = (element: Block): TBElement => {
  const { id, data, links, meta } = element

  const properties: Record<string, string> = {
    href: links[0]?.url,
    rel: links[0].rel,
    uri: links[0].uri,
    type: links[0].type,
    credit: links[0].data.credit,
    text: data.caption,
    html_caption: data.html_caption,
    width: links[0].data.width,
    height: links[0].data.height,
    ...transformSoftcrop(meta) || {}
  }

  return {
    id: id || crypto.randomUUID(), // Must have id, if id is missing positioning in drag'n drop does not work
    class: 'block',
    type: 'tt/visual',
    properties,
    children: [
      {
        id: '',
        type: 'tt/visual/image',
        class: 'void',
        children: [{ text: '' }]
      },
      {
        ...deserializeText({ html_caption: data.html_caption, text: data.caption || '' }),
        type: 'tt/visual/text',
        class: 'text'
      },
      {
        type: 'tt/visual/byline',
        class: 'text',
        children: [{ text: links[0].data.credit ?? '' }]
      }
    ]
  }
}

export function revertVisual(element: TBElement): Block {
  const { id, properties } = element
  const children = element.children as TBElement[] || undefined

  const textNode = children?.find((c) => c.type === 'tt/visual/text')
  const bylineNode = children?.find((c) => c.type === 'tt/visual/byline')

  const captionText = serializeText(textNode)
  const bylineText = serializeText(bylineNode)

  const data: Record<string, string> = {
    credit: toString(bylineText.text),
    height: toString(properties?.height),
    width: toString(properties?.width)
  }

  const caption = toString(captionText.text)
  // Not stringified: in the mirror module it is a tree.
  const html_caption = captionText.html_caption

  return createBlock({
    id,
    type: 'tt/visual',
    data: {
      caption,
      ...(html_caption && { html_caption })
    },
    meta: revertSoftcrop(element),
    links: [
      {
        data,
        rel: toString(properties?.rel),
        type: toString(properties?.type),
        uri: toString(properties?.uri),
        url: toString(properties?.href)
      }
    ]
  })
}
