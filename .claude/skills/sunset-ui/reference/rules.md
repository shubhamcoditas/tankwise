# Sunset UI: which component, and pop-up rules

A summary of the package's guidance. If it disagrees with `llms.txt` or `agents/components/<name>.md` in the
installed package, the package wins.

## Which component for what
| Need | Use |
|---|---|
| App shell, navigation | `Sidebar`, `TopBar`, `Breadcrumb`, `Tabs` |
| Page frame | `Page` > `PageHeader` (title, description, actions) > `Section`s |
| Layout | `Grid`/`GridItem` (12 cols, `span`/`spanMd`/`spanLg`), `Stack` |
| Sign-in / sign-up page | `AuthSplit` template |
| Grouped content | `Card` (never set its width/height; header buttons stay the default small size) |
| Lists of records | `Table` + data-table parts: toolbar, filters, sortable headers, selection, row actions, pager |
| Form fields | `Field` (label, control, description, error) + `FieldError`, with `Input`, `Select`, `Combobox`, `Textarea`, `Checkbox`, `Switch`, `DatePicker` |
| Whole-page loading / failure | `PageState` (loading, or error with retry) |
| Nothing to show | `Empty` (+ `Illustration`), with the primary action when there is one |
| Part of a page loading | `Skeleton`; inline busy indicator `Spinner` |
| Result of an action | `Sonner` toast (success/failure after submit) |
| Persistent notice | `Alert` (in content), `Banner` (page/app level) |
| Status label | `Badge`, filled: `secondary` or a `tone`; never `variant="outline"` |
| Charts | the package's chart components (recharts-based) |

## Pop-ups
- **Dialog** (centred, `size` md or lg): confirmations and one-step create/edit forms.
- **Sheet** (side drawer): row detail, filters, settings. Never a create/edit form.
- Multi-step form: its own page (route), not a pop-up.
- No dialog on a dialog, no drawer on a drawer.
- Content: a title only (no subtitle), the close × on the title line. No Alerts or hints in the body, except a field
  description for format/limits and one destructive Alert for an action error. Refusals (validation, conflicts)
  show as `FieldError` on the field.
- Footer: `Cancel` then one primary button. Focus goes to the first field when it opens.
- Controlled: `open` + `onOpenChange`. Triggers wrap Sunset buttons, never your own `<button>`/`<a>`/`<input>`.

## Forms and API errors
- Validate client-side with the shared Zod schema; on a 400 from the API, map each `details[].path` to its field's
  `FieldError`. Unmapped errors: a destructive `Alert` in a dialog, or a toast on a page.
- Primary button disabled and showing pending state while the mutation runs; success closes the dialog and toasts.

## Icons and buttons
- Phosphor icons only. Picture icons `weight="duotone"`; glyphs (check, minus, plus, x, carets, arrows, chevrons,
  dots, spinner) default weight. Icon-only buttons need their accessible-name prop.
- Primary and secondary text buttons have no icon.

## Spacing and colour cheat sheet
- `var(--sunset-space-1..8, 12)` = 4 px steps; prefer `Stack`/`Grid` `gap`; content gap defaults to 12 px.
- Status: `--sunset-status-{success,warning,info}` with `-foreground`, `-subtle`, `-subtle-foreground`;
  `--sunset-destructive`, `--sunset-destructive-subtle`. Read with `var()`, never assign.
