import type {
  Payload,
  CollectionConfig,
  Plugin,
  CollectionBeforeValidateHook,
  CollectionBeforeChangeHook,
  CollectionAfterChangeHook,
  CollectionBeforeDeleteHook,
  Field,
} from 'payload'
import type { Config } from 'payload'
import { pageTreeFields } from './shared/fields'
import { computeFullPath, slugify, reindexSubtree } from './shared/tree-utils'

/**
 * Helper function to recursively extract all field names from a collection's fields
 */
const getExistingFieldNames = (fields: Field[]): Set<string> => {
  const fieldNames = new Set<string>()
  
  const extractNames = (fieldList: Field[]) => {
    for (const field of fieldList) {
      if ('name' in field && field.name) {
        fieldNames.add(field.name)
      }
      // Check nested fields in tabs, groups, etc.
      if ('fields' in field && Array.isArray(field.fields)) {
        extractNames(field.fields)
      }
      if ('tabs' in field && Array.isArray(field.tabs)) {
        for (const tab of field.tabs) {
          if ('fields' in tab && Array.isArray(tab.fields)) {
            extractNames(tab.fields)
          }
        }
      }
      if ('blocks' in field && Array.isArray(field.blocks)) {
        for (const block of field.blocks) {
          if ('fields' in block && Array.isArray(block.fields)) {
            extractNames(block.fields)
          }
        }
      }
    }
  }
  
  extractNames(fields)
  return fieldNames
}

type PageTreePluginOptions = {
  /** Collections where the page tree replaces the list view */
  collections: string[]
  /** Optional: customize label for the left column */
  treeLabel?: string
}

export const PageTree =
  (opts: PageTreePluginOptions): Plugin =>
  (incoming: Config): Config => {
    const config = { ...incoming }

    // 1) Enrich target collections with additive fields + hooks
    config.collections = config.collections?.map((col: CollectionConfig) => {
      if (!opts.collections.includes(col.slug)) return col

      // Get existing field names to avoid duplicates
      const existingFieldNames = getExistingFieldNames(col.fields || [])
      
      // Only add fields that don't already exist
      const allPluginFields = pageTreeFields(col.slug)
      const additive = allPluginFields.filter((field) => {
        const fieldName = 'name' in field ? field.name : null
        return fieldName && !existingFieldNames.has(fieldName)
      })

      const beforeValidateSlug: CollectionBeforeValidateHook = async ({ data, operation }) => {
        // Respect existing fields — only add behavior
        const title =
          (data as any)?.title ||
          (data as any)?.name ||
          (data as any)?.label ||
          (data as any)?.hero?.heading ||
          'page'
        if (!(data as any).slug || !(data as any).slug.trim()) {
          ;(data as any).slug = slugify(title)
        }
        return data
      }

      const beforeChangeFullPath: CollectionBeforeChangeHook = async ({
        req,
        data,
        originalDoc,
      }) => {
        // compute fullPath based on parent + slug
        const parentID = (data as any).parent || (data as any).parent?.id || null
        ;(data as any).fullPath = await computeFullPath({
          payload: req.payload,
          collection: col.slug,
          parentID,
          slug: (data as any).slug,
        })

        // Keep sort if present, otherwise default to last among siblings
        if (typeof (data as any).sort !== 'number') {
          const siblings = await req.payload.find({
            collection: col.slug as any,
            where: { and: [{ parent: { equals: parentID ?? null } }] },
            limit: 1_000,
            depth: 0,
            sort: '-sort',
          })
          const top = (siblings.docs[0] as any)?.sort ?? 0
          ;(data as any).sort = top + 10
        }

        return data
      }

      const afterChangeCascade: CollectionAfterChangeHook = async ({ req, doc, previousDoc }) => {
        // If parent or slug changed, cascade path to children
        if (!previousDoc) return
        const slugChanged = (previousDoc as any).slug !== (doc as any).slug
        const parentChanged =
          ((previousDoc as any).parent?.id ?? (previousDoc as any).parent) !==
          ((doc as any).parent?.id ?? (doc as any).parent)
        if (slugChanged || parentChanged) {
          await reindexSubtree({ payload: req.payload, collection: col.slug, node: doc })
        }
      }

      const beforeDeleteGuard: CollectionBeforeDeleteHook = async ({ req, id }) => {
        // Disallow delete if node has children
        const children = await req.payload.find({
          collection: col.slug as any,
          where: { parent: { equals: id } },
          limit: 1,
          depth: 0,
        })
        if (children.totalDocs > 0) {
          throw new Error('Cannot delete: this node has subpages. Move or delete children first.')
        }
      }

      const withHooks: CollectionConfig = {
        ...col,
        admin: {
          ...col.admin,
          useAsTitle: col.admin?.useAsTitle || 'title',
          components: {
            ...col.admin?.components,
            views: {
              ...col.admin?.components?.views,
              list: {
                Component: '@/payload-pagetree/admin/AdminTreeView',
              },
            },
          },
        },
        fields: [...(col.fields || []), ...additive],
        hooks: {
          ...col.hooks,
          beforeValidate: [...(col.hooks?.beforeValidate || []), beforeValidateSlug],
          beforeChange: [...(col.hooks?.beforeChange || []), beforeChangeFullPath],
          afterChange: [...(col.hooks?.afterChange || []), afterChangeCascade],
          beforeDelete: [...(col.hooks?.beforeDelete || []), beforeDeleteGuard],
        },
      }

      return withHooks
    })

    // 2) Admin components can be extended here in the future
    // For now, the plugin only adds fields and hooks to collections

    // 3) REST endpoints for tree + move
    config.endpoints = [
      ...(config.endpoints || []),
      {
        path: '/pagetree/:collection/tree',
        method: 'get',
        handler: async (incomingArgs: any) => {
          try {
            // Payload v3 passes different structures depending on context
            const req = incomingArgs.req || incomingArgs
            const payload = incomingArgs.payload || req.payload
            
            // Try different ways to get the collection parameter
            const collection = 
              req.routeParams?.collection ||
              req.params?.collection ||
              incomingArgs.collection ||
              (req.url && new URL(req.url, 'http://localhost').pathname.split('/')[3])
            
            if (!collection || !opts.collections.includes(collection)) {
              return Response.json({ error: 'Not enabled' }, { status: 404 })
            }

            const docs = await payload.find({
              collection: collection as any,
              limit: 10_000,
              depth: 0,
            })

            const byParent = new Map<string | null, any[]>()
            for (const d of docs.docs) {
              const p = (d as any).parent?.id ?? (d as any).parent ?? null
              if (!byParent.has(p)) byParent.set(p, [])
              byParent.get(p)!.push(d)
            }
            const build = (pid: string | null): any[] => {
              const children = byParent.get(pid) || []
              // Sort by the sort field if it exists, otherwise by creation order
              return children
                .sort((a: any, b: any) => {
                  const sortA = a.sort ?? 0
                  const sortB = b.sort ?? 0
                  return sortA - sortB
                })
                .map((n: any) => ({
                  id: n.id,
                  title: n.title || n.name || n.label || n.slug || 'Untitled',
                  slug: n.slug || '',
                  fullPath: n.fullPath || n.slug || '/',
                  isGroup: !!n.isGroup,
                  sort: n.sort ?? 0,
                  children: build(n.id),
                }))
            }

            return Response.json({ tree: build(null) })
          } catch (error) {
            console.error('Error in /pagetree/:collection/tree:', error)
            return Response.json(
              {
                error: 'Failed to fetch tree',
                message: error instanceof Error ? error.message : String(error),
              },
              { status: 500 },
            )
          }
        },
      } as any,
      {
        path: '/pagetree/:collection/move',
        method: 'post',
        handler: async (incomingArgs: any) => {
          try {
            // Payload v3 passes different structures depending on context
            const req = incomingArgs.req || incomingArgs
            const payload = incomingArgs.payload || req.payload
            
            // Try different ways to get the collection parameter
            const collection = 
              req.routeParams?.collection ||
              req.params?.collection ||
              incomingArgs.collection ||
              (req.url && new URL(req.url, 'http://localhost').pathname.split('/')[3])
            
            const body = await req.json()
            const { id, newParent, newSort } = body as {
              id: string
              newParent: string | null
              newSort?: number
            }
            
            if (!collection || !opts.collections.includes(collection)) {
              return Response.json({ error: 'Not enabled' }, { status: 404 })
            }

            const node = await payload.findByID({ collection: collection as any, id, depth: 0 })
            const updated = await payload.update({
              collection: collection as any,
              id,
              data: {
                parent: newParent ?? null,
                sort: typeof newSort === 'number' ? newSort : (node as any).sort,
              } as any,
              depth: 0,
            })
            // cascade is handled by afterChange hook
            return Response.json({ ok: true, node: updated })
          } catch (error) {
            console.error('Error in /pagetree/:collection/move:', error)
            return Response.json(
              {
                error: 'Failed to move node',
                message: error instanceof Error ? error.message : String(error),
              },
              { status: 500 },
            )
          }
        },
      } as any,
    ]

    return config
  }
