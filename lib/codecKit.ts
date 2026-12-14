import {
  create, fromJson, toJson, type JsonValue, type MessageInitShape
} from '@bufbuild/protobuf'
import { BlockSchema, type Block } from '@ttab/elephant-api/newsdoc'
import { TextbitElement, type TBElement, type TBText } from '@ttab/textbit'
import { Node, Text } from 'slate'
import { htmlToTree, treeToHtml } from './shared/html'

/**
 * The codec kit: every runtime helper a block codec may call. A codec imports its values from
 * here and nowhere else (types may come from anywhere): the collab service runs the codecs in a
 * mirror module that carries no editor, no html parser and no protobuf runtime, and its build
 * swaps this one module for a stand-in with the same exports
 * (`apps/chrome/mirror/shims/codecKit.ts`). A codec reaching past it pulls the real library into
 * the module, which the build refuses.
 *
 * Two things differ there. A block is a plain object with every field and no `$typeName`. And an
 * html value is the host's element tree, typed as the string it is here: htmlToTree hands it back
 * and treeToHtml leaves it, so the host serialises it. A codec that treats html as opaque, and
 * only reads and writes it through these two, behaves alike in both.
 *
 * When plugins ship their own codecs this is the surface they are built against, and it moves
 * to the SDK with its stand-in.
 */

export type BlockInit = MessageInitShape<typeof BlockSchema>

/** A block with every field not given at its default. */
export function createBlock(init?: BlockInit): Block {
  return create(BlockSchema, init)
}

/** The block's JSON form. Throws on a block the schema cannot write. */
export function blockToJson(block: Block): JsonValue {
  return toJson(BlockSchema, block)
}

/** A block read from its JSON form. Throws on JSON that is not one. */
export function blockFromJson(json: JsonValue): Block {
  return fromJson(BlockSchema, json)
}

export function isText(value: unknown): value is TBText {
  return Text.isText(value)
}

export function isElement(value: unknown): value is TBElement {
  return TextbitElement.isElement(value)
}

/** Whether two leaves carry the same marks, whatever their text. */
export function sameMarks(leaf: TBText, other: TBText): boolean {
  return Text.equals(leaf, other, { loose: true })
}

/** Every leaf under root, in document order, with its path. */
export function textsOf(root: TBElement | TBText): Generator<[TBText, number[]]> {
  return Node.texts(root) as Generator<[TBText, number[]]>
}

export { htmlToTree, treeToHtml }

/** An id for an element the content names none for, the same wherever the same seed names it. */
export { childScopes, derivedId } from './shared/derivedId'
