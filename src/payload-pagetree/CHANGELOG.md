# Changelog

All notable changes to the Payload PageTree plugin will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2025-10-31

### Added
- Initial release of Payload PageTree plugin
- Hierarchical page tree structure with parent-child relationships
- Auto-computed fullPath field based on page hierarchy
- Drag-and-drop tree view interface in admin panel
- Automatic slug generation from page titles
- Page groups (folder-like organization)
- Move and reorder functionality
- Cascade updates for nested pages
- Delete protection (prevents deletion of pages with children)
- REST API endpoints for tree queries and node movement
- Support for Next.js App Router with catch-all routes
- TypeScript support with full type inference
- Comprehensive documentation and integration guides

### Features
- **Tree View**: Visual hierarchical view with expand/collapse
- **Auto-slugification**: Converts titles to URL-friendly slugs
- **Path Computation**: Automatically computes full paths from hierarchy
- **Cascade Updates**: Moving parents updates all children
- **Sort Order**: Drag to reorder pages among siblings
- **API Endpoints**: 
  - `GET /api/pagetree/:collection/tree` - Get full tree structure
  - `POST /api/pagetree/:collection/move` - Move pages

### Documentation
- README.md with full feature documentation
- INTEGRATION-GUIDE.md with step-by-step Next.js setup
- QUICK-START.md for rapid setup
- Troubleshooting guides and best practices
- TypeScript examples

### Technical Details
- Compatible with Payload CMS v3+
- Supports Next.js 14+ App Router
- Uses efficient BFS algorithms for cascade updates
- Proper indexing on slug and fullPath fields
- Hooks: beforeValidate, beforeChange, afterChange, beforeDelete

## [Unreleased]

### Planned
- Bulk operations (move multiple pages at once)
- Page tree search/filter in admin
- Custom icons for page types
- Breadcrumb generation utility
- Navigation builder helper
- Multi-language support
- Performance optimizations for large trees (10,000+ pages)
- Configurable tree depth limits
- Copy/duplicate with children
- Archive/restore functionality

