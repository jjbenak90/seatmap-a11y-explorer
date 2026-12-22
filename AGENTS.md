# AGENTS.md — seatmap-a11y-explorer

## Stack & Project Layout

- **Runtime & tooling**: React 19, `@jjbenak/accessible-ui-primitives` (shared WCAG 2.2 AA primitives & hooks such as `LiveRegion`, `SkipLink`, `useLiveAnnouncement`, `useRovingFocus2D`, and `rovingFocus2D`), TypeScript 7 (`@typescript/native` for `tsc` + `@typescript/typescript6` side-by-side for Storybook/ESLint; `strict: true`, `isolatedModules: true`, `jsx: "react-jsx"`), Vite 8 (`@vitejs/plugin-react`), Tailwind CSS v4 (`@tailwindcss/vite`, imported via `@import 'tailwindcss';` + `@source` in `src/index.css`), ESLint 9 flat config (`eslint.config.js` with `typescript-eslint`, `jsx-a11y`, `react-hooks`, `react-refresh`, `eslint-plugin-playwright`, and `eslint-config-prettier`, verified by `eslint.config.test.ts`), Vitest 5 (`jsdom`), Testing Library (`@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom/vitest`), Playwright + `@axe-core/playwright` (`e2e/`), and Storybook 11 (`@storybook/react-vite`, `@storybook/addon-docs`, `remark-gfm`).
- **Runtime & tooling**: React 19, `@jjbenak/accessible-ui-primitives` (shared WCAG 2.2 AA primitives & hooks such as `AccessibleSlider`, `KeyValueList`, `LiveRegion`, `Modal`, `SkipLink`, `useLiveAnnouncement`, `useRovingFocus2D`, and `rovingFocus2D`), TypeScript 7 (`@typescript/native` for `tsc` + `@typescript/typescript6` side-by-side for Storybook/ESLint; `strict: true`, `isolatedModules: true`, `jsx: "react-jsx"`), Vite 8 (`@vitejs/plugin-react`), Tailwind CSS v4 (`@tailwindcss/vite`, imported via `@import 'tailwindcss';` + `@source` in `src/index.css`), ESLint 9 flat config (`eslint.config.js` with `typescript-eslint`, `jsx-a11y`, `react-hooks`, `react-refresh`, `eslint-plugin-playwright`, and `eslint-config-prettier`, verified by `eslint.config.test.ts`), Vitest 5 (`jsdom`), Testing Library (`@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom/vitest`), Playwright + `@axe-core/playwright` (`e2e/`), and Storybook 11 (`@storybook/react-vite`, `@storybook/addon-docs`, `remark-gfm`).
- **Directory layout & colocation** (never create a separate `src/test/` directory):
    - `src/components/<ComponentName>/`: colocates `<Name>.tsx`, `<Name>.test.tsx`, `<Name>.stories.tsx`, and `<Name>.mdx` (`FilterBar`, `SeatDetailsPanel`, `SeatMap`). Shared domain-agnostic primitives (such as `LiveRegion` and `SkipLink`) are imported from `@jjbenak/accessible-ui-primitives`.
    - `src/components/<ComponentName>/`: colocates `<Name>.tsx`, `<Name>.test.tsx`, `<Name>.stories.tsx`, and `<Name>.mdx` (`FilterBar`, `SeatDetailsPanel`, `SeatMap`, `ShortcutsLegendModal`). Shared domain-agnostic primitives (such as `AccessibleSlider`, `KeyValueList`, `LiveRegion`, `Modal`, and `SkipLink`) are imported from `@jjbenak/accessible-ui-primitives`.
    - `src/hooks/`: `use<Name>.ts` colocated with `use<Name>.test.{ts,tsx}` (`useLiveAnnouncement`, `useSeatMapNavigation`).
    - `src/lib/`: pure domain logic (`dealScore`, `filters`, `rovingFocus`) colocated with `<name>.test.ts`.
    - `src/data/`: deterministic venue fixtures (`mockVenueEvents.ts`).
    - `src/types/`: shared domain types, unions, and defaults (`venue.ts`).
    - `src/App.{tsx,test.tsx,stories.tsx,mdx}`: top-level application shell, integration tests, stories, and docs.
    - `.storybook/`: `main.ts`, `preview.ts`, and `preview-head.html` (inline SVG favicon to avoid `/favicon.ico` 404s in standalone canvas tabs).
    - `e2e/`: Playwright real-browser E2E and `@axe-core/playwright` WCAG 2.2 AA audit tests (`seatmap-a11y.spec.ts`), configured by `playwright.config.ts`.
    - `.github/workflows/ci.yml`: GitHub Actions CI running format, lint, typecheck, Vitest, app/Storybook builds, and Playwright E2E tests.

## Naming Conventions

- **Files & directories**:
    - Component folders and files: `PascalCase` (`SeatDetailsPanel/SeatDetailsPanel.tsx`).
    - Custom hooks: `camelCase` prefixed with `use` (`useSeatMapNavigation.ts`).
    - Utilities, data, and types: `camelCase` (`dealScore.ts`, `mockVenueEvents.ts`, `venue.ts`).
    - Tests, stories, and docs: `<base>.test.{ts,tsx}`, `<base>.stories.tsx`, `<base>.mdx`.
- **Symbols & exports**:
    - Prefer named exports (`export function SeatMap`, `export interface SeatMapProps`, `export function useLiveAnnouncement`, `export interface UseLiveAnnouncementResult`); only `App.tsx` also provides a default export.
    - Callback props use `on<Event>` (`onFiltersChange`, `onSelectSeat`, `onFocusSeatChange`, `onClearSelection`, `onConfirmSeat`); internal handlers use `handle<Action>` (`handleToggleSeatOnMap`, `handleSkipToMap`).
    - Constants and configuration maps use `SCREAMING_SNAKE_CASE` (`DEFAULT_FILTER_STATE`, `ROW_BAND_TOLERANCE`, `DEAL_TIER_THRESHOLDS`, `DEAL_BADGE_CONFIG`, `SCORING_WEIGHTS`) with `as const` or `Record<UnionType, ...>`.
    - Test factories and wrappers follow `make<Entity>(overrides)` (`makeSeat`, `makeSeatListing`, `makeEnrichedSeat`, `makeFakeEvent`), `render<Component>(overrides)`, and `Interactive<Component>Wrapper` in stories.
    - Domain IDs & test selectors: section IDs `SEC-<CODE>` (`SEC-104`, `SEC-FLR-A`), seat IDs `<sectionId>-<row>-<seatNumber>` (`SEC-104-3-1`), and kebab-case `data-testid` values (`seat-node-${seat.id}`, `filter-match-summary`, `seat-confirmation-banner`).

## Formatting, Styling & Code Conventions

- **Prettier (`.prettierrc`)**: tabs (`useTabs: true`, `tabWidth: 4`), single quotes, semicolons, ES5 trailing commas, and automatic Tailwind class sorting via `prettier-plugin-tailwindcss` (`tailwindStylesheet: "./src/index.css"`). Always format `.ts`, `.tsx`, `.mdx`, `.md`, `.html`, `.css`, and `.json` files.
- **Tailwind CSS v4 only**: do not use inline `style={{ ... }}` props in components or stories. Size SVGs via Tailwind classes (`h-auto w-full`) rather than invalid SVG presentation attributes such as `height="auto"`.
- **No magic numbers**: extract pricing constants, deal-score weights/thresholds, SVG row tolerances, timings, and test fixture values into grouped `SCREAMING_SNAKE_CASE` `as const` constants.
- **No nested ternaries**: use flat early-return helper functions (e.g., `describePriceComparison`, `classifyDealTier`, `getSeatFill`) or typed `Record<...>` config maps.
- **TypeScript & React discipline**:
    - Use `import type` (or inline `type` specifiers) for type-only imports (`isolatedModules: true`).
    - Represent currency in integer cents (`*Cents`) and format via `formatCentsToDollars` to avoid floating-point drift.
    - Keep utility functions pure and non-mutating (`[...items].sort(...)`).
    - Never trigger side effects (such as live announcements) inside React `setState((prev) => ...)` updater functions (breaks under React StrictMode).
    - Use React `useId()` for collision-free `<label htmlFor>` bindings and explicit ternary `? (...) : null` for conditional JSX rendering.

## Testing & Storybook Conventions

- **Vitest & Testing Library**:
    - Colocate tests matching `src/**/*.{test,spec}.{ts,tsx}` (configured in `vitest.config.ts`).
    - Always simulate interactions with `@testing-library/user-event` (`userEvent.setup()`) rather than `fireEvent`. (For jsdom `<input type="range">` controls lacking native arrow-key stepping, use the native `HTMLInputElement.prototype` value setter helper `setRangeInputValue`.)
    - Prefer accessible async queries in priority order: **`findByRole`** first, then other `findBy*` queries, over `getBy*` or `data-testid` queries; reserve `queryBy*` for asserting absence.
    - When using `vi.useFakeTimers()`, pass `advanceTimers: vi.advanceTimersByTime.bind(vi)` to `userEvent.setup(...)` and tear down with `vi.runOnlyPendingTimers(); vi.useRealTimers();` (`vitest.setup.ts` maps `globalThis.jest.advanceTimersByTime` for RTL compatibility).
- **Storybook 11 & MDX**:
    - Use CSF3 (`Meta<typeof Component>`, `StoryObj<typeof Component>`) under `Components/<Name>` and `App/SeatMapExplorer`.
    - Pair every `.stories.tsx` with a colocated `.mdx` attached via `<Meta of={*Stories} />`, live `<Canvas of={...} />` blocks, and explicit GFM Markdown Props tables (`remark-gfm` is wired in `.storybook/main.ts` because TS 7 does not expose auto-docgen controls).
    - Mark story-only inspector/preview chrome `aria-hidden="true"` so screen-reader testing hears only real component output.

## Accessibility & Rendering Invariants

- **Landmarks & skip link**: render a `sr-only focus:not-sr-only focus:fixed` skip link (`Skip to interactive seat map`) that focuses the active `[tabindex="0"]` seat directly without layout shift, and expose `banner`, `main`, `region` (`Seat filter controls`, `Arena seating chart`), and `complementary` (`Selected seat details`).
- **2D roving focus & visual order**:
    - Keep `<svg role="application" aria-roledescription="seat map">` with full `viewBox` dimensions (`event.viewBox.width` × `event.viewBox.height`) and Tailwind `h-auto w-full`.
    - Maintain a single `tabIndex="0"` entry point across reachable seats, skip unavailable/sold seats, and block mouse focus (`onMouseDown` `preventDefault()`) on unavailable seats.
    - Band cross-section rows with `ROW_BAND_TOLERANCE` (`12` SVG units): render `<g>` seat nodes via `sortSeatsInReadingOrder` so DOM order matches visual order (starting at Lower Bowl 104 Row 1), wrap `ArrowLeft`/`ArrowRight` cleanly across row edges and list ends, and require `|dy| > ROW_BAND_TOLERANCE` for `ArrowUp`/`ArrowDown` so adjacent slightly-offset rows do not capture vertical moves.
- **Unified seat selection**:
    - Focusing/arrowing on `SeatMap` previews the seat in `SeatDetailsPanel` (`focusedSeatId ?? selectedSeatId`).
    - Pressing `Enter`/`Space` (or clicking) on `SeatMap` and clicking **Select Seat ($...)** in `SeatDetailsPanel` both set the same `selectedSeatId` (blue `✓` on the map + visual confirmation banner).
    - Toggling off on the map clears `selectedSeatId` while keeping the focused seat previewed; clicking **Clear selection** or applying filters that exclude the seat clears selection and banner cleanly.
- **Screen-reader speech hygiene (Windows Narrator & NVDA)**:
    - Keep `aria-label` stable on focused controls: do not splice `'Selected'` into a seat's `aria-label` (rely on `aria-pressed`), and keep `FilterBar`'s price-slider `aria-label` static while exposing live dollar values via `aria-valuetext`.
    - Do not duplicate `aria-live` on `role="status"` or `role="alert"` in `LiveRegion`, do not add `role="status"` to the visual confirmation banner in `App`, and keep `FilterBar`'s match summary as a single plain text node.
    - Route zero-match filter states to the assertive `role="alert"` channel and clear stale announcements on non-zero filter changes.
    - Flatten `SeatDetailsPanel` price-breakdown list items with `<span role="none" className="sr-only">` + `aria-hidden="true"` visual columns, and omit redundant `aria-label` on `<ul>` directly beneath `<h3>All-In Price Breakdown</h3>`.
- **Non-color visual cues (WCAG 1.4.1)**: pair color with distinct shapes (rounded squares for ADA seats, circles for standard), glyphs (`✓` selected, `×` sold, centered white dot for great deals), reduced opacity for `filtered-out`, and a high-contrast double focus ring rendered only while an available seat has DOM focus.

## Agent Workflow & Commit Delivery

- **Manual test plan on every commit**: Always provide a comprehensive manual test plan alongside every change set / commit covering affected UI flows, keyboard navigation, screen-reader (Narrator/NVDA) behavior, Storybook stories, and browser console checks as applicable.
- **Conventional Commit message with body on every commit**: Always provide a ready-to-use Conventional Commit message (`type(scope): concise summary`) with a multi-paragraph or bulleted body for every commit.
- **Shared primitives boundary (`@jjbenak/accessible-ui-primitives`)**: Keep domain-agnostic accessibility primitives and hooks in `@jjbenak/accessible-ui-primitives` (do not duplicate extracted primitives locally), and preserve `resolve.dedupe` in `vite.config.ts` and `@source` in `src/index.css`.

## Windows PowerShell 5.1 & Verification Commands

- PowerShell 5.1 does not support `&&` as a command separator; chain commands with `;` or check `$LASTEXITCODE`.
- Always run formatting, linting, typecheck, and tests before committing:
    - `npm run format; npm run check` (runs `format:check`, `lint`, `typecheck`, and `test`)
    - `npm run test:e2e` (real-browser Playwright + axe-core WCAG 2.2 AA suite)
- Keep Storybook builds green when adding or updating stories or `.mdx` docs:
    - `npm run build-storybook` (delete generated `storybook-static` if not needed)
- Commit using Conventional Commits (`type(scope): concise summary`) with a multi-paragraph or bulleted body:
    - `git add <files>; git commit -m "type(scope): concise summary" -m "Context paragraph..." -m "- Key change 1`n- Key change 2"`
