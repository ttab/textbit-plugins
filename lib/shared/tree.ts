// The element tree an html-carrying value is read and written as: the html's own structure
// with the escaping taken out. Shared by the browser and the mirror module, so it imports
// nothing.

export type TreeNode = { text: string } | TreeElement

export interface TreeElement {
  element: string
  // Only present when non-empty, so a tree prints the same wherever it was built.
  attributes?: Record<string, string>
  children: TreeNode[]
}

/**
 * Which element a mark is written as. Fixed attributes are written as given and must match on
 * read; an attribute list names the keys the mark's own value carries, so a leaf holding
 * `{ 'core/comment': { id, kind } }` would read and write `<comment id kind>`.
 */
export interface MarkElement {
  element: string
  attributes?: Record<string, string> | string[]
}

// In serialisation order: the first wraps the text closest, as the stored bytes have it.
export const MARKS: Record<string, MarkElement> = {
  'core/bold': { element: 'strong' },
  'core/italic': { element: 'em' },
  'core/underline': { element: 'span', attributes: { class: 'underline' } },
  'core/comment': { element: 'comment', attributes: ['id', 'kind'] }
}

/**
 * Makes the text codec write and read a mark a plugin brings, wrapped outside the marks before it.
 * Register it in every bundle that runs the text codec, before any text is read: an element
 * without its mark is read as its words alone, and the mark is lost when the text is written back.
 */
export function registerMark(key: string, mark: MarkElement): void {
  MARKS[key] = mark
}

// Leaf keys older documents may still carry, read as the mark they meant.
export const MARK_ALIASES: Record<string, string> = {
  'core/strong': 'core/bold',
  'core/em': 'core/italic'
}

/** Which data keys hold html, by block type, so a host knows what to parse into a tree. */
export const HTML_KEYS: ReadonlyArray<{ type: string, data: string }> = [
  { type: 'core/text', data: 'text' },
  { type: 'tt/print-text', data: 'text' },
  { type: 'core/image', data: 'html_caption' },
  { type: 'tt/visual', data: 'html_caption' },
  { type: 'core/table', data: 'tbody' }
]
