# seatmap-a11y-explorer

An accessibility-first interactive SVG arena seat map explorer built with React 19, TypeScript 7, Vite 8, and Tailwind CSS v4.

The project showcases a deterministic concert arena fixture (**The Midnight Tour — Omaha Arena Night** at **CHI Health Center Omaha**; 4 sections, 60 seats, 52 available) designed to demonstrate keyboard-first 2D spatial navigation, screen-reader speech hygiene (verified with Windows Narrator and NVDA), WCAG 1.4.1 non-color visual cues, transparent all-in pricing, and Deal Score ranking.

## Features

- **2D spatial roving focus (`SeatMap`, `useSeatMapNavigation`, `rovingFocus`)**
    - Single `tabIndex="0"` entry point across reachable seats inside `<svg role="application" aria-roledescription="seat map">`.
    - Seat nodes render in visual reading order (`Lower Bowl 104` → `Floor A` → `Lower Bowl 112` → `Upper Center 208`) using cross-section row banding (`ROW_BAND_TOLERANCE = 12` SVG units).
    - `ArrowLeft` / `ArrowRight` wrap cleanly across row edges and list ends; `ArrowUp` / `ArrowDown` jump across distinct row bands; `Home` / `End` jump to the first/last available seat.
    - Automatically skips sold and filtered-out seats and blocks mouse focus on unavailable seats.
- **Screen-reader speech hygiene (Windows Narrator & NVDA)**
    - `Skip to interactive seat map` skip link (`sr-only focus:not-sr-only focus:fixed`) moves focus directly to the active seat without layout shift.
    - Named semantic landmarks: `banner`, `main`, `region` (`Seat filter controls`, `Arena seating chart`), and `complementary` (`Selected seat details`).
    - Dual-channel `LiveRegion` separates polite updates (`role="status"`) from assertive zero-match alerts (`role="alert"`) without duplicate `aria-live` attributes or double announcements.
    - Stable `aria-label` on focused seats (state communicated via `aria-pressed`), static slider `aria-label` with live dollar `aria-valuetext`, and flattened price-breakdown rows for clean single-stop reading.
- **Non-color visual cues (WCAG 1.4.1)**
    - Distinct seat shapes: rounded squares for ADA wheelchair-accessible seats and circles for standard seats.
    - High-contrast glyphs: `✓` for selected, `×` for sold, centered white dot for Great Deals, reduced opacity for filtered-out seats, and a double focus ring rendered only while an available seat has DOM focus.
- **Transparent all-in pricing & Deal Score engine**
    - Integer-cent currency representation (`*Cents`) avoids floating-point drift across base price, 18% service fee, and $5 facility fee.
    - Deterministic `1.0–10.0` Deal Score comparing each seat's all-in price against its section median alongside sightline quality and aisle/ADA perks (`Great Deal` ≥ 8.5, `Good Deal` ≥ 7.0, `Fair Price` ≥ 5.0, `Above Market` < 5.0).
- **Unified seat preview, selection, and filtering**
    - Focusing or arrowing through seats previews details immediately in `SeatDetailsPanel`; activating a seat via `Enter` / `Space`, clicking the seat, or clicking **Select Seat** all commit the same selection and confirmation banner.
    - Filtering by max all-in price (`AccessibleSlider`), minimum deal rating, section, ADA accessibility, or aisle seats dynamically updates the map, clears excluded selections, and recovers roving focus to a remaining available seat.
- **Keyboard shortcuts & visual legend modal (`ShortcutsLegendModal`)**
    - Powered by `<Modal>` from `@jjbenak/accessible-ui-primitives` (`role="dialog"`, `aria-modal="true"`, `useFocusTrap`, `useInert` background freezing, `useScrollLock`, and HTML/SVG `useFocusReturn`).
    - Opens from the header **Keyboard shortcuts & legend (`?`)** button or the global `?` shortcut (guarded against editable form controls) and restores focus directly to the triggering button or SVG seat on `Escape`.

## Tech Stack

| Layer                | Tools                                                                                                                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| UI & Styling         | React 19, `@jjbenak/accessible-ui-primitives`, Tailwind CSS v4 (`@tailwindcss/vite`)                                                                                                                         |
| Language             | TypeScript 7 (`@typescript/native` for `tsc`) + TypeScript 6 (`@typescript/typescript6` side-by-side for ESLint & Storybook compiler API)                                                                    |
| Build & Dev Server   | Vite 8 (`@vitejs/plugin-react`)                                                                                                                                                                              |
| Linting & Formatting | ESLint 9 flat config (`typescript-eslint`, `jsx-a11y`, `react-hooks`, `react-refresh`, `eslint-plugin-playwright`, `eslint-config-prettier`), Prettier 3 (`prettier-plugin-tailwindcss`), markdownlint       |
| Testing              | Vitest 5 (`jsdom` + Node ESLint config tests), Testing Library (`@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`), Playwright + `@axe-core/playwright` (WCAG 2.2 AA E2E) |
| CI                   | GitHub Actions (`.github/workflows/ci.yml`) running formatting, lint, typecheck, unit/integration tests, builds, and Playwright E2E audits                                                                   |
| Component Docs       | Storybook 11 (`@storybook/react-vite`, `@storybook/addon-docs`, `remark-gfm`)                                                                                                                                |

## Getting Started

### Prerequisites

- Node.js 22+ and npm

### Install & Run

```bash
npm install
```

Start the standalone web app (default: `http://localhost:5173`):

```bash
npm run dev
```

Or launch Storybook to inspect individual components and MDX documentation (default: `http://localhost:6006`):

```bash
npm run storybook
```

## Available Scripts

| Command                   | Description                                                    |
| ------------------------- | -------------------------------------------------------------- |
| `npm run dev`             | Start Vite dev server for the standalone application           |
| `npm run build`           | Build the production bundle into `dist/`                       |
| `npm run preview`         | Preview the production build locally                           |
| `npm run storybook`       | Start Storybook 11 dev server on port `6006`                   |
| `npm run build-storybook` | Build static Storybook bundle into `storybook-static/`         |
| `npm test`                | Run all Vitest unit, integration, and ESLint config tests once |
| `npm run test:watch`      | Run Vitest in interactive watch mode                           |
| `npm run test:e2e`        | Run Playwright real-browser E2E & axe-core WCAG 2.2 AA tests   |
| `npm run test:e2e:ui`     | Open Playwright interactive UI test runner                     |
| `npm run typecheck`       | Run TypeScript type checking (`tsc --noEmit`)                  |
| `npm run check`           | Run format check, ESLint, typecheck, and Vitest in sequence    |
| `npm run lint`            | Lint the codebase with ESLint 9                                |
| `npm run lint:fix`        | Lint and auto-fix fixable ESLint issues                        |
| `npm run format`          | Format all supported files with Prettier                       |
| `npm run format:check`    | Verify Prettier formatting without writing changes             |

## Keyboard & Screen-Reader Controls

| Input                            | Behavior                                                                                                   |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `Tab` / `Shift+Tab`              | Moves across skip link, filter controls, the single active seat in the map, and `SeatDetailsPanel` actions |
| **Skip to interactive seat map** | Appears on initial `Tab` focus; jumps directly to the active seat in the map                               |
| `ArrowRight` / `ArrowLeft`       | Moves horizontally across available seats in visual reading order, wrapping across rows and ends           |
| `ArrowDown` / `ArrowUp`          | Moves vertically to the nearest available seat in an adjacent row band                                     |
| `Home` / `End`                   | Jumps to the first or last available seat matching current filters                                         |
| `Enter` / `Space`                | Toggles selection on the focused available seat and announces the update via `LiveRegion`                  |
| `?`                              | Opens the **Keyboard Shortcuts & Visual Legend** modal (ignored while inside editable form controls)       |
| `Escape`                         | Closes the shortcuts modal and restores focus to the triggering header button or SVG seat                  |

## Project Structure

Tests, Storybook stories, and MDX docs are colocated next to their source files:

```text
.
├── .github/workflows/ci.yml    # GitHub Actions CI (quality checks, builds, Playwright E2E)
├── .storybook/                 # Storybook 11 config, preview, and inline SVG favicon head
├── e2e/
│   └── seatmap-a11y.spec.ts    # Playwright real-browser keyboard & axe-core WCAG 2.2 AA suite
├── src/
│   ├── components/
│   │   ├── FilterBar/            # Price slider (AccessibleSlider), deal/section selects, ADA/aisle checkboxes + tests/stories/mdx
│   │   ├── SeatDetailsPanel/     # Deal score summary, perks, all-in price breakdown (KeyValueList) + tests/stories/mdx
│   │   ├── SeatMap/              # Accessible SVG arena chart, aria-label helper + tests/stories/mdx
│   │   └── ShortcutsLegendModal/ # Focus-trapped shortcuts & visual legend dialog (Modal) + tests/stories/mdx
│   ├── data/
│   │   └── mockVenueEvents.ts  # Deterministic CHI Health Center Omaha arena fixture
│   ├── hooks/
│   │   ├── useLiveAnnouncement.ts
│   │   └── useSeatMapNavigation.ts
│   ├── lib/
│   │   ├── dealScore.ts        # Integer-cent pricing & deterministic 1.0–10.0 Deal Score calculation
│   │   ├── filters.ts          # Pure filter predicates and seat status derivation
│   │   └── rovingFocus.ts      # 2D spatial reading-order sorting and directional navigation
│   ├── types/
│   │   └── venue.ts            # Shared domain types, unions, and default filter state
│   ├── App.tsx                 # Top-level application shell (+ App.test.tsx, App.stories.tsx, App.mdx)
│   ├── index.css               # Tailwind CSS v4 entry point
│   └── main.tsx                # Standalone Vite entry point
├── AGENTS.md                   # Repository architecture, style, and accessibility invariants
├── eslint.config.js            # ESLint 9 flat configuration
├── eslint.config.test.ts       # Vitest verification suite for ESLint rules
├── .markdownlint.json          # Markdownlint settings aligned with Prettier
├── .prettierrc                 # Prettier configuration (tabs, width 4, Tailwind class sorting)
├── playwright.config.ts        # Playwright configuration (Chromium + Vite webServer reuse)
├── tsconfig.json               # TypeScript compiler options
├── vite.config.ts              # Vite 8 + React + Tailwind v4 configuration
└── vitest.config.ts            # Vitest 5 + jsdom test runner configuration
```

## Verification

Run the full quality suite before committing:

```powershell
npm run format; npm run format:check
npm run lint; npm run typecheck; npm test
npm run test:e2e
```

- **Automated unit & integration tests**: 11 colocated test suites (99 tests) exercising domain logic, hooks, component accessibility, full `App` keyboard/filter/modal workflows via `@testing-library/user-event`, and ESLint rule enforcement (`eslint.config.test.ts`).
- **Real-browser E2E & axe-core tests**: `npm run test:e2e` launches Chromium via Playwright against the live Vite app (5 end-to-end specs), verifying zero console/page errors, skip-link & 2D keyboard navigation, selection synchronization, filter recovery, focus-trapped modal & SVG focus restoration, and zero WCAG 2.0/2.1/2.2 AA violations via `@axe-core/playwright`.
- **Storybook verification**: `npm run build-storybook` verifies all CSF3 stories and `.mdx` documentation pages compile cleanly.

## Next Steps

Planned enhancements to build on top of the current architecture:

1. **Multi-seat selection & group finder**: Support selecting multiple seats with a running all-in subtotal (still in integer cents) and a ticket-quantity filter that highlights contiguous adjacent seats in the same row.
2. **Accessible list/table view toggle**: Pair the 2D SVG seat map with a sortable semantic `<table>` view (sortable by all-in price, Deal Score, section, or row) for keyboard and screen-reader users who prefer linear browsing.
3. **Visual legend & High Contrast (`forced-colors`) mode**: Add an explicit visual legend mapping shapes and glyphs (`ADA` rounded square, `Great Deal` white dot, `Selected` checkmark, `Sold` cross) and verify Windows High Contrast (`forced-colors: active`) and dark-mode contrast ratios.
4. **~~Keyboard shortcuts & legend modal (`?`)~~** _(Completed via `ShortcutsLegendModal` + `@jjbenak/accessible-ui-primitives` `<Modal>`)_: Accessible, focus-trapped dialog (`role="dialog"`, `inert` background freezing, `Escape` dismissal, and HTML/SVG focus restoration) documenting all keyboard shortcuts and non-color seat cues.
5. **Multi-event switcher & URL-synced filters**: Support switching between multiple arena/theater fixtures while syncing active filters and seat selection to URL query parameters for shareable deep links.
