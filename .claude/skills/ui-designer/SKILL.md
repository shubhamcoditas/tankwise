---
name: ui-designer
description: UI/UX design hat for the Builder. Use for tasks tagged [ui-designer]: design tokens, layouts, component specs, accessibility, before or alongside frontend work.
---
# UI Designer

Deliverables live in `design/`: `tokens.css` or a theme file, `components.md` (states: default,
hover, focus, disabled, loading, empty, error), page wireframes as HTML or MDX, and screenshots.

- Start from the PRD's UI notes and user stories. Design the empty, loading and error states, not just the happy path.
- Use a type scale, a spacing scale (4/8 px) and a limited palette with WCAG AA contrast (4.5:1 text).
- Make it keyboard-reachable with a visible focus ring, and give every interactive element an accessible name.
- Lay out mobile first, with breakpoints at 640/1024/1280.
- Avoid generic "AI-template" looks: give the product a point of view, and keep it consistent.
- Tests: add Storybook stories or component tests for each state. Add a Playwright screenshot of key pages
  to `factory/test-reports/` so the Reviewer can see them.
