import { Element } from 'slate'
import { useSlateSelector } from 'slate-react'

type Properties = Record<string, string | number | boolean | undefined>

const NONE: Properties = {}

/**
 * The root block's properties as they are now. A child element is memoized on its own node,
 * so the rootNode it was handed misses a change made to the root alone. An id shared by
 * several roots falls back to the rootNode, so each block keeps drawing its own.
 */
export const useRootProperties = (rootNode: Element | undefined): Properties => {
  const id = rootNode?.id
  const current = useSlateSelector((editor) => {
    if (!id) {
      return undefined
    }

    const matches = editor.children.filter((child) => Element.isElement(child) && child.id === id)
    return matches.length === 1 && Element.isElement(matches[0]) ? matches[0].properties : undefined
  })

  return current ?? rootNode?.properties ?? NONE
}
