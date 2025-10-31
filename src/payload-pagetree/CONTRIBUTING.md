# Contributing to Payload PageTree

Thank you for your interest in contributing to Payload PageTree!

## Development Setup

1. Clone the repository
2. The plugin is located in `src/payload-pagetree/`
3. Make your changes
4. Test with the included example project

## Project Structure

```
payload-pagetree/
├── index.ts              # Main plugin entry point
├── admin/                # Admin UI components
│   ├── AdminTreeView.tsx # Tree view component
│   └── AdminSplitRoute.tsx
├── shared/               # Shared utilities
│   ├── fields.ts         # Field definitions
│   └── tree-utils.ts     # Tree operations
└── docs/                 # Documentation
```

## Making Changes

### Plugin Core (`index.ts`)

This file contains:
- Plugin configuration
- Field injection logic
- Hooks (beforeValidate, beforeChange, afterChange, beforeDelete)
- REST API endpoint definitions

### Admin Components (`admin/`)

React components for the admin panel:
- Tree view interface
- Drag-and-drop functionality
- Split view routing

### Shared Utilities (`shared/`)

Reusable functions:
- `slugify()` - Convert strings to URL-friendly slugs
- `computeFullPath()` - Calculate full path from hierarchy
- `reindexSubtree()` - Update all descendant paths

## Testing Your Changes

1. Create test pages in the admin
2. Try various operations:
   - Create root pages
   - Create nested pages
   - Move pages between parents
   - Reorder pages
   - Delete pages
3. Verify frontend routing works
4. Check that paths update correctly

## Code Style

- Use TypeScript
- Follow existing code formatting
- Add comments for complex logic
- Use arrow functions for React components
- Keep functions small and focused

## Submitting Changes

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Update documentation if needed
6. Submit a pull request

## Reporting Issues

When reporting bugs, please include:
- Payload CMS version
- Next.js version
- Steps to reproduce
- Expected behavior
- Actual behavior
- Screenshots if applicable

## Feature Requests

We welcome feature requests! Please:
- Check if it already exists in issues
- Describe the use case
- Explain why it would be useful
- Provide examples if possible

## Questions?

Feel free to open an issue for questions or discussion.

Thank you for contributing!

