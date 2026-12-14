import type { Block } from '@ttab/elephant-api/newsdoc'
import type { TBElement } from '@ttab/textbit'
import { transformText, revertText } from './Text/codec'
import { transformImage, revertImage } from './Image/codec'
import { transformVisual, revertVisual } from './TTVisual/codec'
import { transformFactbox, revertFactbox } from './Factbox/codec'
import { transformUnorderedList, transformOrderedList, revertList } from './List/codec'
import { transformPrintText, revertPrintText } from './PrintText/codec'
import { transformTvListing, revertTvListing } from './TVListing/codec'
import { transformTable, revertTable } from './Table/codec'

// The codecs without the plugins around them: what a bundle that carries no editor imports.

export { transformText, revertText } from './Text/codec'
export { transformImage, revertImage } from './Image/codec'
export { transformVisual, revertVisual } from './TTVisual/codec'
export { transformFactbox, revertFactbox } from './Factbox/codec'
export { transformUnorderedList, transformOrderedList, revertList } from './List/codec'
export { transformTable, revertTable } from './Table/codec'
export { transformPrintText, revertPrintText } from './PrintText/codec'
export { transformTvListing, revertTvListing } from './TVListing/codec'
export { transformSoftcrop, revertSoftcrop } from './shared/softcrop'
export { OPAQUE_TYPE, toOpaqueElement, fromOpaqueElement, isOpaqueElement } from './shared/opaque'
export {
  serializeText, deserializeText, serializeNode, deserializeNode, serializeHtml, deserializeHtml,
  htmlToTree, treeToHtml, HTML_KEYS, MARKS, registerInlineCodec, registerMark
} from './shared/serialization'
export type { MarkElement, TreeElement, TreeNode, InlineCodec } from './shared/serialization'

export interface BlockCodec {
  toElement: (block: Block) => TBElement
  fromElement: (element: TBElement) => Block
}

/** Every block codec by the element type its plugin registers, as the plugins wire them. */
export const BLOCK_CODECS: Record<string, BlockCodec> = {
  'core/text': { toElement: transformText, fromElement: revertText },
  'core/unordered-list': { toElement: transformUnorderedList, fromElement: revertList },
  'core/ordered-list': { toElement: transformOrderedList, fromElement: revertList },
  'core/image': { toElement: transformImage, fromElement: revertImage },
  'tt/visual': { toElement: transformVisual, fromElement: revertVisual },
  'core/factbox': { toElement: transformFactbox, fromElement: revertFactbox },
  'core/table': { toElement: transformTable, fromElement: revertTable },
  'tt/print-text': { toElement: transformPrintText, fromElement: revertPrintText },
  'tt/tv-listing': { toElement: transformTvListing, fromElement: revertTvListing }
}
