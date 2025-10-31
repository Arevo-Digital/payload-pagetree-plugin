import type { Field } from 'payload'

export const pageTreeFields = (collectionSlug: string): Field[] => [
  {
    name: 'slug',
    type: 'text',
    required: true,
    index: true,
    admin: {
      description: 'URL-friendly identifier',
    },
  },
  {
    name: 'fullPath',
    type: 'text',
    required: true,
    index: true,
    admin: {
      readOnly: true,
      description: 'Auto-computed full path from parent + slug',
    },
  },
  {
    name: 'parent',
    type: 'relationship',
    relationTo: collectionSlug,
    hasMany: false,
    admin: {
      description: 'Parent page or group (null = root)',
    },
  },
  {
    name: 'isGroup',
    type: 'checkbox',
    defaultValue: false,
    admin: {
      description: 'Groups are folders, pages are leaves',
    },
  },
  {
    name: 'sort',
    type: 'number',
    required: true,
    defaultValue: 0,
    admin: {
      description: 'Order among siblings',
    },
  },
]

