# Design

1. Delete the "A2UI Lab" `<a href="#/a2ui-lab">` from `TopBar.tsx` and the `account-lab` menu item from `AccountMenu.tsx`; drop `.account-lab` rules from `index.css`.
2. `lib/route.ts`: remove the `a2ui-lab` page type, parse and hash cases. `#/a2ui-lab` then parses to `{ page: 'home' }` through the existing fallback.
3. `AppShell.tsx`: remove the lazy `A2uiLabPage` import and its route branch.
4. Delete lab-only files in `components/a2ui/`: `A2uiLabPage.tsx(+test)`, `useA2uiLab.ts(+test)`, `parseLabInput.ts(+test)`, `samples.ts(+test)`, `a2ui-lab.css`. Keep `labCatalog`, `LabMarkdown`, `BlockedMedia`, `mediaUrl`, `a2ui-theme.css` (imported by `agent/ChatSurface.tsx` and `markdownConfig.tsx`). Before deleting, grep each file for importers outside the lab.
5. Remove the `lab` icon only if no other component uses it.
6. Tests: update `TopBar.test.tsx` and `route.test.ts` (assert no Lab link; `#/a2ui-lab` parses to home). Delete `e2e/a2ui-lab.e2e.ts`; in `e2e/responsive.e2e.ts` replace the "Phone top bar: A2UI Lab moves..." test with a phone top-bar check that has no Lab link and no sideways scroll, and delete "Lab on small screens".
7. README: drop Lab mentions.
