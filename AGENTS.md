# AGENTS.md — seatmap-a11y-explorer

## Stack & Structure

- React + TypeScript application using Vite, Vitest, and Storybook (v11 with `@storybook/addon-docs`).
- Core components: `FilterBar`, `SeatMap`, `SeatDetailsPanel`, `LiveRegion`, and top-level `App` shell (`src/App.tsx`, `src/App.test.tsx`, `src/App.stories.tsx`, `src/App.mdx`).
- Hooks & utilities: `useLiveAnnouncement`, `useSeatMapNavigation`, `rovingFocus`, `dealScore`, and `filters`.

## Formatting & Build Rules

- Follow Prettier rules across all code, tests, stories, and MDX docs: tabs (`tabWidth: 4`), single quotes, semicolons, ES5 trailing commas, and Tailwind utility class sorting (`prettier-plugin-tailwindcss`).
- Always run `npm run format:check` (or `npm run format`), `npm test`, and `npm run typecheck` (`tsc --noEmit`) before committing.
- Keep `npm run build-storybook` green when adding or updating stories or `.mdx` documentation.

## Accessibility & Rendering Invariants

- Preserve 2D arrow-key, `Home`, and `End` roving `tabIndex` navigation in `SeatMap` while skipping unavailable/sold seats and keeping a single `tabIndex="0"` entry point.
- Keep `role="application"` on the seat map SVG with full `viewBox` dimensions (`width` and `height` from `event.viewBox`) and use Tailwind classes (`h-auto w-full`) rather than `height="auto"` as an SVG presentation attribute.
- Maintain non-color visual signifiers alongside color (WCAG 1.4.1), such as distinct seat shapes/glyphs (`✓`, `×`, accessible/aisle indicators).
- Route zero-match filter states to the assertive live channel while avoiding duplicate speech between `FilterBar`'s status summary, `LiveRegion` announcements, and confirmation banners.
- Automatically clear `selectedSeatId` and `confirmedSeat` when filter changes exclude the active seat.

## Windows PowerShell 5.1 Commands

- PowerShell 5.1 does not support `&&` as a command separator; chain commands with semicolons `;` or `if ($LASTEXITCODE -eq 0)`.
- Format and check style:
  `npm run format; npm run format:check`
- Run unit/integration tests and typecheck:
  `npm test; npm run typecheck`
- Build Storybook:
  `npm run build-storybook`
- Stage and commit with a Conventional Commit subject and multi-paragraph body:
  `git add -u; git commit -m "type(scope): concise summary" -m "Body paragraph 1..." -m "Body paragraph 2..."`
