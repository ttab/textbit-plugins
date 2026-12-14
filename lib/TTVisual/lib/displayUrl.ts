export const displayUrl = (
  baseUrl: string | undefined,
  href: string | undefined
): string | undefined => {
  if (baseUrl === undefined || !href) {
    return undefined
  }

  const mediaType = href.includes('/media/graphic/') ? 'graphics' : 'images'
  return `${baseUrl.replace(/\/+$/, '')}/api/${mediaType}/${href.split('/').pop()}`
}
