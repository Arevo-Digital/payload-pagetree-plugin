'use client'
import React from 'react'
import AdminTreeView from './AdminTreeView'

const SplitRoute: React.FC<{ params?: { collection?: string } }> = () => {
  return (
    <div style={{ padding: '1rem' }}>
      <AdminTreeView />
    </div>
  )
}

export default SplitRoute
