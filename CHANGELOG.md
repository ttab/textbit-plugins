# @ttab/textbit-plugins

## 1.9.1

### Patch Changes

- An image or tt/visual shows the crop its block holds now: a saved crop no longer leaves the
  previous one drawn until the page is reloaded, and a crop is saved onto the block's current
  properties rather than the ones it first rendered with. The crop dialog starts from the stored
  crop once when it opens, so a re-render while cropping no longer throws the crop in progress
  back to where it started.

## 1.9.0

### Minor Changes

- Adds `@ttab/textbit-plugins/codec-kit`: every runtime helper a block codec may call (block
  construction and JSON, the slate and textbit helpers the codecs use, and `htmlToTree` /
  `treeToHtml`), which the codecs now take from it and nowhere else. The collab service's mirror
  module swaps this one module for a stand-in, where it used to stand in for slate, textbit,
  newsdoc, protobuf and the html codec one by one.

- The text codecs can read and write html-carrying values as element trees
  (`{ text } | { element, attributes, children }`) instead of html strings, and a
  `codecs` entry point exposes the block codecs without React or styles, for the mirror
  module. Image and visual captions pass `html_caption` through unchanged. The table codec
  reads and writes `tbody` through the same tree, and `HTML_KEYS` lists `tbody` of
  `core/table`.

- A leaf plugin now styles a leaf whose mark value is an object, not only `true`, so a mark can
  carry attributes.

  textbit-plugins adds the `Comment` leaf plugin: the `core/comment` mark, whose value is
  `{ id, kind }`, rendered as a yellow highlight with no tools or popover. It is the mark the
  text codec reads from and writes to `<comment id kind>`.

- Carry a factbox's unrenderable nested blocks as opaque elements instead of throwing, and write them back unchanged. Adds OPAQUE_TYPE, toOpaqueElement, fromOpaqueElement and isOpaqueElement exports.

- A link with no address yet, as the link tool makes before one is typed, is written as its words
  alone instead of as `<a href="">`, which the repository rejects. An inline codec's `write` may now
  return the children alone, and adjacent text a codec leaves that way is written as one text node.

- Add an `Opaque` plugin that shows a block carried as `x-collab/opaque` as a read-only placeholder, with a configurable `label`, instead of Textbit's `UNKNOWN OBJECT` debug view.

- The codecs take and return `@ttab/elephant-api`'s protobuf-es `Block`, now that the package
  is Connect-ES: a block they build comes from `create(BlockSchema, …)` and carries the
  message's `$typeName`. Requires `@ttab/elephant-api` 0.25 or later.

- Exports codecs converting each plugin's element to and from a NewsDoc `Block`: `transformText`/`revertText` and the same pairing for Image, TTVisual, Factbox, Table, PrintText, print articles and TVListing, plus `transformOrderedList`/`transformUnorderedList` over a shared `revertList`. Also exports the `serializeNode`/`deserializeNode` and `serializeText`/`deserializeText` helpers they build on.

  Adds `@ttab/elephant-api`, `escape-html`, `node-html-parser` and `slate-hyperscript` as dependencies.

- TTVisual takes a `baseUrl` option, the base path the host app serves its image proxy
  under. The image is shown through `<baseUrl>/api/images/<file>` (or `api/graphics`), built
  when it is rendered, and without `baseUrl` from its `proxy` or `href`. `transformVisual` no
  longer emits a `proxy` property or reads `BASE_URL` from the environment.

### Patch Changes

- Adds the `allowInlines` constraint to textbit. When it is `false`, no inline element can be
  created in a component: the toolbar hides inline actions there, dropping a group that holds
  nothing else, and their hotkeys do nothing. An inline already in the value keeps its tools.

  Image and visual captions and bylines in textbit-plugins set `allowInlines: false`, so
  neither can take a link any longer. Saving a caption that held one used to drop the linked
  words. `deserializeText` and `serializeText` now keep them, and any bold or italic on them,
  and drop only the link.

- A link or a factbox list with no id is named from its block and its position when it is written, instead of a random id, so writing unchanged content twice gives the same result. A nested block is named by its path, so two that share an id do not give their links one id. The codec kit exports `derivedId` and `childScopes`, and `revertText`, `revertList` and `serializeHtml` take an optional scope for it.

- An image or visual caption whose html is an empty element tree is read from its plain text, as an empty html string already was.

- An embedded factbox keeps every link on the block. The codec took the first link as the
  factbox's source whatever its `rel`, and wrote back only that link, as `rel: 'source'`, so a
  factbox whose first link was a subject link lost its real source and every other link on
  the first save, and "Edit the original" opened the subject. The source is now the link with
  `rel: 'source'`, and changing the original replaces only that link.

- The factbox codec skips carried links that are not well-formed links, such as `null`, numbers, strings, objects with no field set, or objects with a wrongly typed field or nested link, instead of losing every other link on them or writing them back as blank links. The check is shared with the TV listing codec.

- Drop the unused slate-hyperscript dependency.

- An image or visual caption whose html has elements but no text, or only whitespace, is read from its plain text, as an empty html caption already was.

- A line break standing alone between two differently formatted runs is no longer dropped when
  the text is read, so the two lines no longer run together on the next save.

- A list item, a print text and its role, a factbox title and the text fields of a TV listing
  save every word they hold. Each codec read only the first piece of text, so a bold or italic
  word or a link cut off everything after it on save, and an item that opened with a link saved
  empty. They now save the words of every piece, links included. The print text role, factbox
  title and TV listing fields save them as plain text, without the bold, italic or link.

- A list item or print text holding `&` or `<`, such as H&M or AT&T, saves. The repository
  validates both fields as HTML, and their codecs wrote them as raw text, so every save of the
  document was refused until the character was removed. Both are now read and written as HTML,
  like a paragraph: those characters are escaped, and bold, italic and links are kept. A value
  with no markup and none of `& < > " '` saves exactly as before; a stored `"`, `'` or `>` is
  written as an entity on its next save.

- An opaque carrier made by the collab service's mirror module holds html values as element trees,
  which a factbox's nested image or table brings into a browser through staging. Reading one back
  now writes those values as html instead of failing to read the block, which made the factbox
  throw on every save.

- Text inside an image, factbox, `tt/visual`, print text or TV listing block can be selected
  in a read-only editor. Their wrappers were always draggable, so a selection started a
  native drag instead; they now follow the editor's `readOnly`, as Textbit's own blocks do.

- A table cell holding `&` or `<` survives a save. The table codec wrote a cell's decoded
  text, and its `colspan` and `rowspan`, back unescaped, so a stored `&amp;` came back as a
  bare `&` and `&lt;b&gt;` as a tag that the next load parsed, losing the cell. Cell text and
  both attributes are now escaped; a stored `"` or `'` is written as an entity on its next
  save.

- An article with a table can be saved again after an edit. The table codec wrote back only
  `tbody` and dropped `data.meta`, which the schema requires, so every status change on an edited
  article holding a table was refused. `meta` is now carried through, and written empty when the
  table had none.

- The TV listing's channel field renders its text leaf, hidden behind the channel picker. Slate
  0.147 refuses an element that does not render its children.

- The TV listing codec keeps every link on the block, in its original order, instead of rebuilding them from the channel alone. A listing with a self link and no channel link used to lose that link on the first save and read as changed as soon as it was opened.

- The TV listing codec skips carried links that are not well-formed links, such as `null`, numbers, strings, or objects with a wrongly typed field or nested link, instead of failing on them or writing them back as links.

- Updated dependencies:
  - @ttab/elephant-api@0.25.0

## 1.8.1

### Patch Changes

- dependencies updates:
    - Updated dependency [`slate@^0.147.4` ↗︎](https://www.npmjs.com/package/slate/v/0.147.4) (from `^0.126.2`, in `peerDependencies`)
    - Updated dependency [`slate-react@^0.147.3` ↗︎](https://www.npmjs.com/package/slate-react/v/0.147.3) (from `^0.126.4`, in `peerDependencies`)

- dependencies updates:
    - Updated dependency [`yjs@^13.6.33` ↗︎](https://www.npmjs.com/package/yjs/v/13.6.33) (from `^13.6.32`, in `peerDependencies`)

- dependencies updates:
    - Updated dependency [`tailwind-merge@^3.7.0` ↗︎](https://www.npmjs.com/package/tailwind-merge/v/3.7.0) (from `^3.0.2`, in `dependencies`)

- A new factbox's headline is the `factboxNewTitle` option exactly as given. The plugin no longer
  appends a colon or defaults to "Facts", so pass the full title (e.g. "Fakta:"); without one the
  headline starts empty.

- Factbox: always show the remove button instead of only on hover, and hide "Edit the original factbox" when the factbox has no saved original document.

## 1.8.0

### Minor Changes

- Removes the OEmbed plugin. Nothing registered it: not the monorepo chrome, not
  the standalone elephant-chrome that production runs, and chrome has no NewsDoc
  transformation for core/oembed, so such blocks could never be read or written.
  It could not have worked either way, since its consume returned the input MIME
  type rather than the core/oembed it declared, and the pipe discards a result
  whose type does not match.

### Patch Changes

- Set default role text value to 'question' in print-text action handler instead of empty string.

- The TV listing init dialog confirms on Enter when the form is valid, the same as clicking
  'Lägg till'. Enter is left alone when focus is on the channel combobox or the footer buttons.

## 1.7.0

### Minor Changes

- Empty links are removed rather than left behind, parseImageId no longer has a default export, and the package carries the MIT license text its manifest always claimed. It now depends on a @ttab/textbit range instead of an exact version, so consumers do not end up with two copies, and its slate-react peer moves to ^0.125.1 to match textbit.

### Patch Changes

- dependencies updates:
    - Updated dependency [`slate@^0.126.2` ↗︎](https://www.npmjs.com/package/slate/v/0.126.2) (from `^0.124.1`, in `peerDependencies`)
    - Updated dependency [`slate-react@^0.126.4` ↗︎](https://www.npmjs.com/package/slate-react/v/0.126.4) (from `^0.125.1`, in `peerDependencies`)

- Moves the package's repository link on GitHub Packages to the monorepo. The manifest already names it; a publish is what makes the registry act on it, and publish permission follows that link.

## 1.7.0-beta.3

### Patch Changes

- dependencies updates:
    - Updated dependency [`slate@^0.126.2` ↗︎](https://www.npmjs.com/package/slate/v/0.126.2) (from `^0.124.1`, in `peerDependencies`)
    - Updated dependency [`slate-react@^0.126.4` ↗︎](https://www.npmjs.com/package/slate-react/v/0.126.4) (from `^0.125.1`, in `peerDependencies`)

## 1.7.0-beta.2

### Patch Changes

- Moves the package's repository link on GitHub Packages to the monorepo. The manifest already names it; a publish is what makes the registry act on it, and publish permission follows that link.

## 1.7.0-beta.0

### Minor Changes

- Empty links are removed rather than left behind, parseImageId no longer has a default export, and the package carries the MIT license text its manifest always claimed. It now depends on a @ttab/textbit range instead of an exact version, so consumers do not end up with two copies, and its slate-react peer moves to ^0.125.1 to match textbit.

### Patch Changes

- Updated dependencies:
  - @ttab/textbit@1.7.0-beta.0
