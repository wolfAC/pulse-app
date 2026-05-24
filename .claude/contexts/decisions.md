# Decisions

## Redux Toolkit chosen over Zustand

Reason:
- predictable structure
- devtools
- existing ecosystem fit
- Note: Now used primarily for UI state and global settings. Persistent data has been migrated to Dexie.js for better performance and offline capabilities.

## App Router only

Reason:

- server components
- layout support

## shadcn/ui adopted

Reason:

- accessibility
- composability

## react-hook-form for Complex Modals

Reason:
- Prevents full-dialog rerenders during typing.
- Simplifies validation logic.
- Provides better performance for forms with multiple controlled inputs.
