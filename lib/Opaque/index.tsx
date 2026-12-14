import type { TBComponentProps, TBPluginInitFunction } from '@ttab/textbit'
import { EyeOffIcon } from 'lucide-react'
import { OPAQUE_TYPE } from '../shared/opaque'
import { cn } from '../cn'

const DEFAULT_LABEL
  = 'This content cannot be shown or edited here.'

function OpaqueBlock({ children, options }: TBComponentProps) {
  const label = typeof options?.label === 'string' ? options.label : DEFAULT_LABEL

  return (
    <div>
      <div
        contentEditable={false}
        className={cn(
          'flex items-center gap-2 my-1 px-2 py-1 rounded-sm text-sm select-none',
          'text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700'
        )}
      >
        <EyeOffIcon aria-hidden style={{ width: '1em', height: '1em', flexShrink: 0 }} />
        <span>{label}</span>
      </div>
      {children}
    </div>
  )
}

/** Renders a carried block as a read-only placeholder instead of Textbit's debug fallback. */
export const Opaque: TBPluginInitFunction = (options) => {
  return {
    class: 'void',
    name: OPAQUE_TYPE,
    options,
    componentEntry: {
      class: 'void',
      component: OpaqueBlock
    }
  }
}
