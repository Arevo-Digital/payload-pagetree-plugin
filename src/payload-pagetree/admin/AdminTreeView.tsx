'use client'
import React from 'react'
import { useRouter, useParams } from 'next/navigation'

type Node = {
  id: string
  title: string
  slug: string
  fullPath: string
  isGroup: boolean
  isIndex?: boolean
  sort: number
  children: Node[]
}

const NodeRow: React.FC<{
  node: Node
  depth: number
  collection: string
  onMove: (id: string, newParent: string | null, newSort?: number) => void
  onCreate: (parent: string | null, isGroup: boolean) => void
  onOpen: (id: string) => void
}> = ({ node, depth, collection, onMove, onCreate, onOpen }) => {
  const [open, setOpen] = React.useState(true)
  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',

          padding: '8px 12px',
          paddingLeft: depth * 12,
          borderBottom: '1px solid var(--theme-elevation-100)',
        }}
      >
        <button
          onClick={() => setOpen(!open)}
          aria-label="toggle"
          style={{
            marginRight: 8,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontSize: '14px',
          }}
        >
          {node.children?.length ? (open ? '▾' : '▸') : '·'}
        </button>
        <span
          onClick={() => onOpen(node.id)}
          style={{ cursor: 'pointer', fontWeight: node.isGroup ? 600 : 400, flex: 1 }}
          title={node.fullPath}
        >
          {node.title}
          {node.isGroup ? ' (group)' : ''}
          {node.isIndex ? ' [homepage]' : ''}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={() => onCreate(node.id, false)}
            style={{
              padding: '4px 8px',
              fontSize: '12px',
              background: 'var(--theme-elevation-100)',
              border: 'none',
              borderRadius: '3px',
              cursor: 'pointer',
            }}
          >
            + Page
          </button>
          <button
            onClick={() => onCreate(node.id, true)}
            style={{
              padding: '4px 8px',
              fontSize: '12px',
              background: 'var(--theme-elevation-100)',
              border: 'none',
              borderRadius: '3px',
              cursor: 'pointer',
            }}
          >
            + Group
          </button>
        </div>
      </div>
      {open &&
        node.children?.map((c) => (
          <NodeRow
            key={c.id}
            node={c}
            depth={depth + 1}
            collection={collection}
            onMove={onMove}
            onCreate={onCreate}
            onOpen={onOpen}
          />
        ))}
    </div>
  )
}

const AdminTreeView: React.FC = () => {
  const params = useParams()
  const router = useRouter()

  // Extract collection from URL - in Payload admin, the URL is /admin/collections/{collection}
  const collection = React.useMemo(() => {
    if (typeof window !== 'undefined') {
      const pathParts = window.location.pathname.split('/')
      const collectionsIndex = pathParts.indexOf('collections')
      if (collectionsIndex !== -1 && pathParts[collectionsIndex + 1]) {
        const collectionName = pathParts[collectionsIndex + 1]
        console.log('Detected collection:', collectionName)
        return collectionName
      }
    }
    console.log('Using default collection: pages')
    return 'pages'
  }, [])

  const [data, setData] = React.useState<{ tree: Node[] }>({ tree: [] })
  const [loading, setLoading] = React.useState(true)

  const fetchData = React.useCallback(async () => {
    try {
      setLoading(true)
      const res = await fetch(`/api/pagetree/${collection}/tree`)
      if (!res.ok) {
        console.error('Failed to fetch tree:', res.statusText)
        return
      }
      const json = await res.json()
      setData(json)
    } catch (error) {
      console.error('Error fetching tree:', error)
    } finally {
      setLoading(false)
    }
  }, [collection])

  React.useEffect(() => {
    fetchData()
  }, [fetchData])

  const openEditor = (id: string) => {
    router.push(`/admin/collections/${collection}/${id}`)
  }

  const createChild = async (parent: string | null, isGroup: boolean) => {
    try {
      const timestamp = Date.now()
      const payload: any = {
        parent,
        isGroup,
        title: isGroup ? `New group ${timestamp}` : `New page ${timestamp}`,
      }

      // For non-groups, provide empty layout (backend will handle validation)
      if (!isGroup) {
        payload.layout = []
      }

      console.log('Creating page with payload:', payload)

      const res = await fetch(`/api/${collection}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const errorText = await res.text()
        console.error('Failed to create page:', errorText)
        try {
          const errorJson = JSON.parse(errorText)
          const errorMsg = errorJson.errors?.[0]?.message || errorText
          alert(`Failed to create page: ${errorMsg}`)
        } catch {
          alert(`Failed to create page: ${res.statusText}`)
        }
        return
      }

      const doc = await res.json()
      console.log('Created document:', doc)
      await fetchData()

      // Navigate to the newly created page
      const docId = doc?.doc?.id || doc?.id
      if (docId) {
        openEditor(docId)
      }
    } catch (error) {
      console.error('Error creating page:', error)
      alert('Failed to create page. Check console for details.')
    }
  }

  const move = async (id: string, newParent: string | null, newSort?: number) => {
    await fetch(`/api/pagetree/${collection}/move`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, newParent, newSort }),
    })
    await fetchData()
  }

  return (
    <div style={{ padding: '1rem', backgroundColor: 'var(--theme-elevation-0)' }}>
      <div style={{ marginBottom: '1rem', display: 'flex', gap: '8px', alignItems: 'center' }}>
        <button
          onClick={() => createChild(null, false)}
          style={{
            padding: '8px 16px',
            fontSize: '14px',
            background: 'var(--theme-elevation-500)',
            color: 'var(--theme-elevation-0)',
            border: 'none',
            borderRadius: '3px',
            cursor: 'pointer',
            fontWeight: 600,
          }}
          disabled={loading}
        >
          + Root Page
        </button>
        <button
          onClick={() => createChild(null, true)}
          style={{
            padding: '8px 16px',
            fontSize: '14px',
            background: 'var(--theme-elevation-400)',
            color: 'var(--theme-elevation-0)',
            border: 'none',
            borderRadius: '3px',
            cursor: 'pointer',
            fontWeight: 600,
          }}
          disabled={loading}
        >
          + Root Group
        </button>
        {loading && <span style={{ color: 'var(--theme-elevation-400)' }}>Loading...</span>}
      </div>
      <div
        style={{
          border: '1px solid var(--theme-elevation-150)',
          borderRadius: '4px',
          overflow: 'hidden',
        }}
      >
        {loading ? (
          <div
            style={{ padding: '2rem', textAlign: 'center', color: 'var(--theme-elevation-400)' }}
          >
            Loading tree...
          </div>
        ) : data?.tree?.length > 0 ? (
          data.tree.map((n: Node) => (
            <NodeRow
              key={n.id}
              node={n}
              depth={0}
              collection={collection}
              onMove={move}
              onCreate={createChild}
              onOpen={openEditor}
            />
          ))
        ) : (
          <div
            style={{ padding: '2rem', textAlign: 'center', color: 'var(--theme-elevation-400)' }}
          >
            No pages yet. Create a root page to get started.
          </div>
        )}
      </div>
    </div>
  )
}

export default AdminTreeView
