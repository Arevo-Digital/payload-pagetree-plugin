import type { Payload } from 'payload'

export const slugify = (s: string): string =>
  s
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-+|-+$/g, '')

export async function computeFullPath({
  payload,
  collection,
  parentID,
  slug,
}: {
  payload: Payload
  collection: string
  parentID: string | null
  slug: string
}): Promise<string> {
  if (!parentID) return '/' + slug
  const parent = await payload.findByID({ collection: collection as any, id: parentID, depth: 0 })
  const prefix = (parent as any).fullPath?.replace(/\/+$/, '') || ''
  return `${prefix}/${slug}`
}

export async function reindexSubtree({
  payload,
  collection,
  node,
}: {
  payload: Payload
  collection: string
  node: any
}): Promise<void> {
  // BFS cascade
  const queue = [node]
  while (queue.length) {
    const cur = queue.shift()!
    const children = await payload.find({
      collection: collection as any,
      where: { parent: { equals: cur.id } },
      limit: 10_000,
      depth: 0,
      sort: 'sort',
    })
    for (const child of children.docs as any[]) {
      const newFull = (cur.fullPath?.replace(/\/+$/, '') || '') + '/' + child.slug
      if (child.fullPath !== newFull) {
        const updated = await payload.update({
          collection: collection as any,
          id: child.id,
          data: { fullPath: newFull } as any,
          depth: 0,
        })
        queue.push(updated)
      } else {
        queue.push(child)
      }
    }
  }
}
