import type { TBPluginInitFunction } from '@ttab/textbit'

import {
  BoldIcon,
  ItalicIcon,
  UnderlineIcon
} from 'lucide-react'

const Bold: TBPluginInitFunction = () => {
  return {
    class: 'leaf',
    name: 'core/bold',
    actions: [{
      name: 'toggle-bold',
      tool: () => <BoldIcon style={{ width: '0.8em', height: '0.8em' }} />,
      hotkey: 'mod+b',
      handler: () => true
    }],
    getStyle: () => {
      return 'font-bold'
    }
  }
}
const Italic: TBPluginInitFunction = () => {
  return {
    class: 'leaf',
    name: 'core/italic',
    actions: [{
      name: 'toggle-italic',
      tool: () => <ItalicIcon style={{ width: '0.8em', height: '0.8em' }} />,
      hotkey: 'mod+i',
      handler: () => true
    }],
    getStyle: () => {
      return 'italic'
    }
  }
}

const Underline: TBPluginInitFunction = () => {
  return {
    class: 'leaf',
    name: 'core/underline',
    actions: [{
      name: 'toggle-underline',
      hotkey: 'mod+u',
      tool: () => <UnderlineIcon style={{ width: '0.8em', height: '0.8em' }} />,
      handler: () => true
    }],
    getStyle: () => {
      return 'underline'
    }
  }
}

// A highlight only: the value is `{ id, kind }`, and nothing in the editor resolves the id yet.
const Comment: TBPluginInitFunction = () => {
  return {
    class: 'leaf',
    name: 'core/comment',
    getStyle: () => {
      return 'bg-yellow-200 dark:bg-yellow-700'
    }
  }
}

export {
  Bold,
  Italic,
  Underline,
  Comment
}
