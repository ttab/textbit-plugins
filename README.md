# Textbit core plugins

This package provides a set of core plugins for the Textbit editor

## Install

Published to GitHub Packages, not npmjs, so the `@ttab` scope needs mapping. GitHub
Packages requires a token even for public packages, so an install without one fails
with a 401. In `.npmrc`:

```
@ttab:registry=https://npm.pkg.github.com/
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

```sh
npm install @ttab/textbit-plugins
```

## Inline elements

The text codec writes an inline element, such as a link, as an html element and reads it back
through an inline codec: the inline's type, the element it is written as, and the two functions
between them. A codec may write an inline as its children alone, as `core/link` does for a link
with no address yet. `core/link` and `<a>` come with the package. A plugin that brings an inline
of its own registers its codec with `registerInlineCodec` in every bundle that runs the text
codec, the app's and, in chrome, the collab service's mirror module, before any text is read: an
element without a codec is read as its words alone, and the inline is lost when the text is
written back. A mark a plugin brings is registered the same way, with `registerMark`: the leaf
key, the element it is written as and the attributes its value carries. A codec runs in the
mirror module, so it uses plain code and the codec kit's helpers only.

## Host configuration

Plugins take what only the host app knows as options when they are constructed.

`TTVisual({ baseUrl })` shows an image through the host's image proxy at
`<baseUrl>/api/images/<file>` (`api/graphics` for a graphic), built from the block's `href`
when it is rendered. The address is never part of the editor value or the document, so a
shared editor value carries nothing tied to one deployment. A host served at the root
passes `''`. Without `baseUrl` the image is shown from the `proxy` it was handed, or from its
`href`.
