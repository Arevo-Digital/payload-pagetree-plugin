import { PayloadRequest, CollectionSlug } from 'payload'

const collectionPrefixMap: Partial<Record<CollectionSlug, string>> = {
  posts: '/posts',
  pages: '',
}

type Props = {
  collection: keyof typeof collectionPrefixMap
  slug: string
  req: PayloadRequest
}

export const generatePreviewPath = ({ collection, slug }: Props) => {
  // Allow empty strings, e.g. for the homepage
  if (slug === undefined || slug === null) {
    return null
  }

  // Encode to support slugs with special characters (including nested paths)
  const encodedSlug = encodeURIComponent(slug)

  // For pages, the slug might already be a fullPath (e.g., "parent/child")
  // so we don't add the collection prefix if it already starts with /
  const pathPrefix = collectionPrefixMap[collection] || ''
  const fullPath = slug.startsWith('/') ? slug : `${pathPrefix}/${slug}`

  const encodedParams = new URLSearchParams({
    slug: encodedSlug,
    collection,
    path: fullPath,
    previewSecret: process.env.PREVIEW_SECRET || '',
  })

  const url = `/next/preview?${encodedParams.toString()}`

  return url
}
