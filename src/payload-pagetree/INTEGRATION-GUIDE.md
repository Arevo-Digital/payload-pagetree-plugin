# Payload PageTree - Next.js Integration Guide

This guide walks through all the steps needed to integrate the Payload PageTree plugin with your Next.js App Router after installation.

## Prerequisites

- Payload CMS v3+
- Next.js 14+ with App Router
- The PageTree plugin installed and configured in `payload.config.ts`

## Problem: Why These Changes Are Needed

By default, Payload's page routing examples use a simple `[slug]` dynamic route that only matches single segments (e.g., `/about`, `/contact`). The PageTree plugin creates hierarchical pages with paths like `/products/category/item`, which require a **catch-all route** to work properly.

Additionally, we need to update all queries to use the `fullPath` field instead of just `slug` to correctly resolve nested pages.

## Step-by-Step Integration

### Step 1: Remove Duplicate Slug Field

**Location**: `src/collections/Pages/index.ts` (or your pages collection)

**Problem**: The PageTree plugin provides its own `slug` field with auto-slugification and path computation. Having both causes conflicts.

**Change**:

```typescript
// REMOVE these lines:
import { slugField } from 'payload'

// And remove from fields array:
fields: [
  // ... other fields
  slugField(), // DELETE THIS LINE
]
```

**After**:
```typescript
// Just remove the import and field usage
// The plugin provides the slug field automatically
fields: [
  // ... other fields
  // No slugField() needed
]
```

---

### Step 2: Convert to Catch-All Route

**Location**: `src/app/(frontend)/` directory

**Problem**: The `[slug]` route only matches single segments. We need `[[...slug]]` to match nested paths.

**Change**:

1. **Delete** the old route files:
   - `src/app/(frontend)/[slug]/page.tsx`
   - `src/app/(frontend)/[slug]/page.client.tsx`
   - `src/app/(frontend)/page.tsx` (root page - causes conflict with optional catch-all)

2. **Create** new catch-all route directory:
   - `src/app/(frontend)/[[...slug]]/`

The double brackets `[[...slug]]` make it an **optional** catch-all route that matches:
- `/` (root/homepage)
- `/about` (single segment)
- `/products/category` (two segments)
- `/products/category/item` (three segments)
- And so on...

---

### Step 3: Update Page Component

**Location**: `src/app/(frontend)/[[...slug]]/page.tsx`

**Changes Needed**:

1. Update param type from `string` to `string[]`
2. Convert array to path string
3. Query by `fullPath` instead of `slug`
4. Update `generateStaticParams` to split paths

**Full Implementation**:

```typescript
import type { Metadata } from 'next'
import { PayloadRedirects } from '@/components/PayloadRedirects'
import configPromise from '@payload-config'
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'
import { draftMode } from 'next/headers'
import React, { cache } from 'react'
import { homeStatic } from '@/endpoints/seed/home-static'
import { RenderBlocks } from '@/blocks/RenderBlocks'
import { RenderHero } from '@/heros/RenderHero'
import { generateMeta } from '@/utilities/generateMeta'
import PageClient from './page.client'
import { LivePreviewListener } from '@/components/LivePreviewListener'

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const pages = await payload.find({
    collection: 'pages',
    draft: false,
    limit: 1000,
    overrideAccess: false,
    pagination: false,
    select: {
      slug: true,
      fullPath: true, // IMPORTANT: Include fullPath
    },
  })

  const params = pages.docs
    ?.filter((doc) => {
      return doc.slug !== 'home'
    })
    .map((doc) => {
      // Use fullPath if available, fallback to slug
      const path = (doc as any).fullPath || doc.slug
      // Remove leading slash and split into segments
      const pathWithoutSlash = path.startsWith('/') ? path.slice(1) : path
      const slug = pathWithoutSlash.split('/').filter(Boolean)
      return { slug }
    })

  return params
}

// CHANGED: slug is now string[] instead of string
type Args = {
  params: Promise<{
    slug?: string[]
  }>
}

export default async function Page({ params: paramsPromise }: Args) {
  const { isEnabled: draft } = await draftMode()
  const { slug: slugArray } = await paramsPromise
  
  // Convert slug array to string path
  const slug = slugArray && slugArray.length > 0 ? slugArray.join('/') : 'home'
  
  const decodedSlug = decodeURIComponent(slug)
  const url = '/' + decodedSlug
  let page: RequiredDataFromCollectionSlug<'pages'> | null

  page = await queryPageBySlug({
    slug: decodedSlug,
  })

  // Remove this code once your website is seeded
  if (!page && slug === 'home') {
    page = homeStatic
  }

  if (!page) {
    return <PayloadRedirects url={url} />
  }

  const { hero, layout } = page

  return (
    <article className="pt-16 pb-24">
      <PageClient />
      <PayloadRedirects disableNotFound url={url} />
      {draft && <LivePreviewListener />}
      <RenderHero {...hero} />
      <RenderBlocks blocks={layout || []} />
    </article>
  )
}

export async function generateMetadata({ params: paramsPromise }: Args): Promise<Metadata> {
  const { slug: slugArray } = await paramsPromise
  const slug = slugArray && slugArray.length > 0 ? slugArray.join('/') : 'home'
  const decodedSlug = decodeURIComponent(slug)
  
  const page = await queryPageBySlug({
    slug: decodedSlug,
  })

  return generateMeta({ doc: page })
}

// IMPORTANT: Query by fullPath instead of slug
const queryPageBySlug = cache(async ({ slug }: { slug: string }) => {
  const { isEnabled: draft } = await draftMode()
  const payload = await getPayload({ config: configPromise })

  // Construct the full path for querying
  const fullPath = slug.startsWith('/') ? slug : '/' + slug

  // Query by fullPath (supports nested pages)
  let result = await payload.find({
    collection: 'pages',
    draft,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    where: {
      fullPath: {
        equals: fullPath,
      },
    },
  })

  // Fallback to slug-based query for backward compatibility
  if (!result.docs?.[0]) {
    result = await payload.find({
      collection: 'pages',
      draft,
      limit: 1,
      pagination: false,
      overrideAccess: true,
      where: {
        slug: {
          equals: slug,
        },
      },
    })
  }

  return result.docs?.[0] || null
})
```

**Create** `src/app/(frontend)/[[...slug]]/page.client.tsx`:

```typescript
'use client'
import { useHeaderTheme } from '@/providers/HeaderTheme'
import React, { useEffect } from 'react'

const PageClient: React.FC = () => {
  const { setHeaderTheme } = useHeaderTheme()

  useEffect(() => {
    setHeaderTheme('light')
  }, [setHeaderTheme])
  
  return <React.Fragment />
}

export default PageClient
```

---

### Step 4: Update Collection Preview Configuration

**Location**: `src/collections/Pages/index.ts`

**Problem**: Preview URLs need to use `fullPath` instead of `slug` for nested pages.

**Change**:

```typescript
export const Pages: CollectionConfig<'pages'> = {
  // ... other config
  admin: {
    defaultColumns: ['title', 'slug', 'updatedAt'],
    livePreview: {
      url: ({ data, req }) =>
        generatePreviewPath({
          // CHANGED: Use fullPath if available
          slug: (data as any)?.fullPath || data?.slug,
          collection: 'pages',
          req,
        }),
    },
    preview: (data, { req }) =>
      generatePreviewPath({
        // CHANGED: Use fullPath if available
        slug: ((data as any)?.fullPath || data?.slug) as string,
        collection: 'pages',
        req,
      }),
    useAsTitle: 'title',
  },
  // ... rest of config
}
```

---

### Step 5: Update Preview Path Generator

**Location**: `src/utilities/generatePreviewPath.ts`

**Problem**: The preview path generator assumes simple slugs and doesn't handle nested paths.

**Change**:

```typescript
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
  if (slug === undefined || slug === null) {
    return null
  }

  const encodedSlug = encodeURIComponent(slug)
  
  // CHANGED: Handle fullPath that already includes forward slashes
  const pathPrefix = collectionPrefixMap[collection] || ''
  const fullPath = slug.startsWith('/') ? slug : `${pathPrefix}/${slug}`

  const encodedParams = new URLSearchParams({
    slug: encodedSlug,
    collection,
    path: fullPath, // CHANGED: Use computed fullPath
    previewSecret: process.env.PREVIEW_SECRET || '',
  })

  const url = `/next/preview?${encodedParams.toString()}`

  return url
}
```

---

### Step 6: Update Revalidation Hooks

**Location**: `src/collections/Pages/hooks/revalidatePage.ts`

**Problem**: Cache revalidation uses `slug` which doesn't match the actual URL for nested pages.

**Change**:

```typescript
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
      // CHANGED: Use fullPath instead of slug
      const fullPath = (doc as any).fullPath || doc.slug
      const path = doc.slug === 'home' ? '/' : fullPath.startsWith('/') ? fullPath : `/${fullPath}`

      payload.logger.info(`Revalidating page at path: ${path}`)

      revalidatePath(path)
      revalidateTag('pages-sitemap')
    }

    // If the page was previously published, revalidate the old path
    if (previousDoc?._status === 'published' && doc._status !== 'published') {
      // CHANGED: Use fullPath for previous doc too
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
    // CHANGED: Use fullPath instead of slug
    const fullPath = (doc as any)?.fullPath || doc?.slug
    const path = doc?.slug === 'home' ? '/' : fullPath?.startsWith('/') ? fullPath : `/${fullPath}`
    
    revalidatePath(path)
    revalidateTag('pages-sitemap')
  }

  return doc
}
```

---

### Step 7: Update Sitemap Generation

**Location**: `src/app/(frontend)/(sitemaps)/pages-sitemap.xml/route.ts`

**Problem**: Sitemap URLs use `slug` which doesn't reflect the actual nested page URLs.

**Change**:

```typescript
import { getServerSideSitemap } from 'next-sitemap'
import { getPayload } from 'payload'
import config from '@payload-config'
import { unstable_cache } from 'next/cache'

const getPagesSitemap = unstable_cache(
  async () => {
    const payload = await getPayload({ config })
    const SITE_URL =
      process.env.NEXT_PUBLIC_SERVER_URL ||
      process.env.VERCEL_PROJECT_PRODUCTION_URL ||
      'https://example.com'

    const results = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      draft: false,
      depth: 0,
      limit: 1000,
      pagination: false,
      where: {
        _status: {
          equals: 'published',
        },
      },
      select: {
        slug: true,
        fullPath: true, // ADDED: Include fullPath
        updatedAt: true,
      },
    })

    const dateFallback = new Date().toISOString()

    const defaultSitemap = [
      {
        loc: `${SITE_URL}/search`,
        lastmod: dateFallback,
      },
      {
        loc: `${SITE_URL}/posts`,
        lastmod: dateFallback,
      },
    ]

    const sitemap = results.docs
      ? results.docs
          .filter((page) => Boolean(page?.slug))
          .map((page) => {
            // CHANGED: Use fullPath if available
            const path = (page as any)?.fullPath || page?.slug
            const url = page?.slug === 'home' 
              ? `${SITE_URL}/` 
              : `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
            
            return {
              loc: url,
              lastmod: page.updatedAt || dateFallback,
            }
          })
      : []

    return [...defaultSitemap, ...sitemap]
  },
  ['pages-sitemap'],
  {
    tags: ['pages-sitemap'],
  },
)

export async function GET() {
  const sitemap = await getPagesSitemap()
  return getServerSideSitemap(sitemap)
}
```

---

## Common Errors and Solutions

### Error: Route Conflict

```
Error: You cannot define a route with the same specificity as a optional catch-all route ("/" and "/[[...slug]]").
```

**Solution**: Delete the separate `src/app/(frontend)/page.tsx` file. The optional catch-all `[[...slug]]` already handles the root route.

---

### Error: 404 on Nested Pages

**Symptoms**: Pages work in admin but return 404 on the frontend.

**Solutions**:
1. Restart your dev server after making routing changes
2. Verify the page is **Published** (not a draft)
3. Check that `fullPath` is set correctly in the admin
4. Ensure you've updated the query to use `fullPath`

---

### Error: Duplicate Slug Field

```
Error: Field 'slug' already exists
```

**Solution**: Remove `slugField()` from your collection config. The plugin provides its own slug field.

---

## Testing Your Integration

### 1. Create Test Pages

In your Payload admin:

1. Create a root page: "Products" (slug: `products`)
   - Check fullPath: `/products`
   
2. Create a child page: "Category" (parent: Products, slug: `category`)
   - Check fullPath: `/products/category`
   
3. Create a grandchild: "Item" (parent: Category, slug: `item`)
   - Check fullPath: `/products/category/item`

### 2. Test Frontend Routes

Visit these URLs:
- `http://localhost:3000/` (homepage)
- `http://localhost:3000/products`
- `http://localhost:3000/products/category`
- `http://localhost:3000/products/category/item`

All should load correctly.

### 3. Test Tree Operations

In the admin tree view:
1. Drag a page to reorder it
2. Drag a page under a different parent
3. Check that fullPath updates automatically

### 4. Test Preview

1. Edit a nested page
2. Click the preview button
3. Should open the correct URL with preview mode

---

## Summary of Changes

| File | Change | Reason |
|------|--------|--------|
| `collections/Pages/index.ts` | Remove `slugField()` | Plugin provides its own |
| `collections/Pages/index.ts` | Use `fullPath` in preview functions | Support nested pages |
| `app/(frontend)/[slug]/` | Delete directory | Replace with catch-all |
| `app/(frontend)/page.tsx` | Delete file | Conflicts with catch-all |
| `app/(frontend)/[[...slug]]/` | Create new route | Support nested paths |
| `app/(frontend)/[[...slug]]/page.tsx` | Query by `fullPath` | Find nested pages |
| `utilities/generatePreviewPath.ts` | Handle nested paths | Preview nested pages |
| `collections/Pages/hooks/revalidatePage.ts` | Use `fullPath` | Revalidate correct URLs |
| `app/(frontend)/(sitemaps)/pages-sitemap.xml/route.ts` | Use `fullPath` in URLs | Correct sitemap URLs |

---

## Need Help?

If you encounter issues:

1. Check the server logs for error messages
2. Verify page data in the admin (slug, fullPath, status)
3. Try clearing `.next` cache: `rm -rf .next`
4. Restart the dev server
5. Check this guide's troubleshooting section

---

## Next Steps

Once integrated, you can:

- Use the tree view to organize your pages
- Drag and drop to restructure
- Query the tree via the REST API
- Build dynamic navigation from the tree structure
- Use page groups to organize sections

Happy building!

