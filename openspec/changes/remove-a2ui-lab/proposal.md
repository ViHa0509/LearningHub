# Remove the A2UI Lab

## Why

The owner no longer needs the A2UI Lab playground (owner request, 2026-12-08). The A2UI chat surfaces stay; they reuse only the catalog, Markdown, media and theme files, not the Lab page.

## What Changes

- **BREAKING (UI):** the "A2UI Lab" link leaves the top bar and the avatar menu (phone), and `#/a2ui-lab` is no longer a route (it falls back to Home like any unknown hash).
- Lab-only code is deleted: `A2uiLabPage`, `useA2uiLab`, `parseLabInput`, `samples`, `a2ui-lab.css`, their tests, the `lab` icon if nothing else uses it, the `.account-lab` CSS, `e2e/a2ui-lab.e2e.ts` and the Lab tests in `e2e/responsive.e2e.ts`.
- Kept (used by the chat): `labCatalog.tsx`, `LabMarkdown.tsx`, `BlockedMedia.tsx`, `mediaUrl.ts`, `a2ui-theme.css` and their tests.

## Capabilities

### Removed Capabilities

- `a2ui-lab`: every requirement of the change `a2ui-lab-playground`.

## Impact

- Frontend only: `TopBar.tsx`, `AccountMenu.tsx`, `AppShell.tsx`, `lib/route.ts`, `components/a2ui/`, `index.css`, their tests, the two e2e files, README mentions.
- No API, database or backup change.
- The notifications requirement that moved the Lab link into the avatar menu on phones no longer applies; the phone top bar must still fit with no sideways scroll.
