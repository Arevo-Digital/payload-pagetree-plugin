# Quick Start Guide

Get the Payload PageTree plugin up and running in 5 minutes.

## Installation

Copy the `payload-pagetree` folder to your project's `src/` directory.

## Configuration

### 1. Add Plugin to Payload Config

```typescript
// src/payload.config.ts
import { PageTree } from './payload-pagetree'

export default buildConfig({
  plugins: [
    PageTree({
      collections: ['pages'],
    }),
  ],
})
```

### 2. Remove Duplicate Slug Field

```typescript
// src/collections/Pages/index.ts
import { slugField } from 'payload' // REMOVE THIS

export const Pages: CollectionConfig = {
  fields: [
    // ... other fields
    slugField(), // REMOVE THIS
  ],
}
```

### 3. Update Route Structure

**Delete these files:**

- `src/app/(frontend)/[slug]/page.tsx`
- `src/app/(frontend)/[slug]/page.client.tsx`
- `src/app/(frontend)/page.tsx`

**Create:** `src/app/(frontend)/[[...slug]]/page.tsx`

```typescript
import { getPayload } from 'payload'
import { cache } from 'react'

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const pages = await payload.find({
    collection: 'pages',
    select: { slug: true, fullPath: true },
    draft: false,
    limit: 1000,
  })

  return (
    pages.docs
      ?.filter((doc) => doc.slug !== 'home')
      .map((doc) => {
        const path = (doc as any).fullPath || doc.slug
        const slug = path.replace(/^\//, '').split('/').filter(Boolean)
        return { slug }
      }) || []
  )
}

type Args = { params: Promise<{ slug?: string[] }> }

export default async function Page({ params }: Args) {
  const { slug: slugArray } = await params
  const slug = slugArray?.length ? slugArray.join('/') : 'home'
  const page = await queryPageBySlug({ slug })

  // Your page rendering logic...
}

const queryPageBySlug = cache(async ({ slug }: { slug: string }) => {
  const payload = await getPayload({ config: configPromise })
  const fullPath = slug.startsWith('/') ? slug : '/' + slug

  const result = await payload.find({
    collection: 'pages',
    where: { fullPath: { equals: fullPath } },
    limit: 1,
  })

  return result.docs?.[0] || null
})
```

**Create:** `src/app/(frontend)/[[...slug]]/page.client.tsx`

```typescript
'use client'
export default function PageClient() {
  return null
}
```

### 4. Update Preview & Revalidation

**Preview** (`src/collections/Pages/index.ts`):

```typescript
admin: {
  livePreview: {
    url: ({ data }) => generatePreviewPath({
      slug: (data as any)?.fullPath || data?.slug,
      collection: 'pages',
    }),
  },
}
```

**Revalidation** (`src/collections/Pages/hooks/revalidatePage.ts`):

```typescript
const fullPath = (doc as any).fullPath || doc.slug
const path = doc.slug === 'home' ? '/' : fullPath
revalidatePath(path)
```

**Sitemap** (`src/app/(frontend)/(sitemaps)/pages-sitemap.xml/route.ts`):

```typescript
select: { slug: true, fullPath: true, updatedAt: true }
// ...
const path = (page as any)?.fullPath || page?.slug
const url = `${SITE_URL}${path}`
```

## That's It!

Restart your dev server and you're ready to go:

```bash
pnpm dev
```

## Test It

1. Create a page "Products" in admin
2. Create a child page "Category" (parent: Products)
3. Visit `/products/category` in your browser

## Need More Details?

- Full documentation: [README.md](./README.md)
- Step-by-step guide: [INTEGRATION-GUIDE.md](./INTEGRATION-GUIDE.md)
