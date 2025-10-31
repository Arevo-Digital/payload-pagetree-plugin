import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { revalidatePath, revalidateTag } from 'next/cache'

import type { Page } from '../../../payload-types'

export const revalidatePage: CollectionAfterChangeHook<Page> = ({
  doc,
  previousDoc,
  req: { payload, context },
}) => {
  if (!context.disableRevalidate) {
    if (doc._status === 'published') {
      // Use fullPath if available (from payload-pagetree), otherwise fallback to slug
      const fullPath = (doc as any).fullPath || doc.slug
      const path = doc.slug === 'home' ? '/' : fullPath.startsWith('/') ? fullPath : `/${fullPath}`

      payload.logger.info(`Revalidating page at path: ${path}`)

      revalidatePath(path)
      revalidateTag('pages-sitemap')
    }

    // If the page was previously published, we need to revalidate the old path
    if (previousDoc?._status === 'published' && doc._status !== 'published') {
      const prevFullPath = (previousDoc as any).fullPath || previousDoc.slug
      const oldPath = previousDoc.slug === 'home' ? '/' : prevFullPath.startsWith('/') ? prevFullPath : `/${prevFullPath}`

      payload.logger.info(`Revalidating old page at path: ${oldPath}`)

      revalidatePath(oldPath)
      revalidateTag('pages-sitemap')
    }
  }
  return doc
}

export const revalidateDelete: CollectionAfterDeleteHook<Page> = ({ doc, req: { context } }) => {
  if (!context.disableRevalidate) {
    // Use fullPath if available (from payload-pagetree), otherwise fallback to slug
    const fullPath = (doc as any)?.fullPath || doc?.slug
    const path = doc?.slug === 'home' ? '/' : fullPath?.startsWith('/') ? fullPath : `/${fullPath}`
    revalidatePath(path)
    revalidateTag('pages-sitemap')
  }

  return doc
}
