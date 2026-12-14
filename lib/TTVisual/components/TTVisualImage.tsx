import type { TBComponentProps } from '@ttab/textbit'
import { useReadOnly } from 'slate-react'
import { Element, Transforms } from 'slate'
import { parseCropString, parseFocusString } from '../../components/CropDialog/softcrop-lib'
import { useRef } from 'react'
import { VisualCrop } from '../../components/CropDialog/VisualCrop'
import { VisualFocus } from '../../components/CropDialog/VisualFocus'
import { CropDialog } from '../../components/CropDialog/CropDialog'
import { displayUrl } from '../lib/displayUrl'

export const TTVisualImage = ({ editor, children, rootNode, options }: TBComponentProps) => {
  const { properties = { href: '' } } = Element.isElement(rootNode) ? rootNode : {}
  const href = properties.href as string

  const focusStr = properties?.focus as string || undefined
  const cropStr = properties?.crop as string || undefined
  const imgContainerRef = useRef<HTMLDivElement>(null)
  const readOnly = useReadOnly()

  const crop = parseCropString(cropStr)
  const focus = parseFocusString(focusStr)

  // Built when shown rather than stored, so the shared editor value carries no
  // deployment's address; a stored proxy is only used when no base path is given.
  const baseUrl = typeof options?.baseUrl === 'string' ? options.baseUrl : undefined
  const src = displayUrl(baseUrl, href) ?? (properties.proxy as string | undefined) ?? href

  return (
    <div contentEditable={false}>
      <div
        ref={imgContainerRef}
        draggable={!readOnly}
        className='relative rounded rounded-xs overflow-hidden'
      >
        <img width='100%' src={src} />

        {!!options?.enableCrop &&
          <>
            {/* Overlay with cutout for crop area */}
            {crop && <VisualCrop crop={crop}/>}

            {/* Focus point indicator */}
            {focus && <VisualFocus focus={focus}/>}

            <CropDialog
              src={src}
              area={crop}
              point={focus}
              onChange={({crop, focus}) => {
                const n = editor.children.findIndex((child) => child.id === rootNode?.id)
                if (n < 0) {
                  return
                }

                // Convert back to string format for storage
                const cropString = crop ? `${crop.x} ${crop.y} ${crop.w} ${crop.h}` : undefined
                const focusString = focus ? `${focus.x} ${focus.y}` : undefined

                Transforms.setNodes(
                  editor,
                  {
                    properties: {
                      // @ts-expect-error TODO: overhaul of typings
                      ...rootNode.properties,
                      crop: cropString,
                      focus: focusString
                    }
                  },
                  { at: [n] }
                )
              }}
            />
          </>
        }
      </div>
      {children}
    </div>
  )
}
