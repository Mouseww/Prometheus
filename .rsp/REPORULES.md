# Repo rules

## Web UI (apps/web)

- **Type scale is fixed at five sizes**: `text-xs` 12px (meta), `text-sm` 13px (controls), `text-base` 14px (body),
  `text-lg` 16px (prompt input, dialog titles), `text-xl` 26px (page titles). The tokens live in `apps/web/src/styles.css`
  (`@theme`). Do not add `text-[Npx]` arbitrary sizes.
- **Accent color is for action and attention only**: the send button, a run in progress, something waiting on the user.
  Pickers, chips and toggles stay in the ink (gray) ramp; the one exception is a dangerous state (rose).
- **Composer keeps a single row of controls**: settings that answer "where and who" (workspace, branch, worktree, agent,
  mode) open from the run settings chip (`RunSettings.tsx`), not as extra rows around the composer.
