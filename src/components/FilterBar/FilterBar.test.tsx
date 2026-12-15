import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MOCK_ARENA_EVENT } from '../../data/mockVenueEvents';
import { enrichListingsWithDealScores } from '../../lib/dealScore';
import { filterListings } from '../../lib/filters';
import {
    DEFAULT_FILTER_STATE,
    type FilterState,
    type VenueSection,
} from '../../types/venue';
import { FilterBar, type FilterBarProps } from './FilterBar';

const COUNTS = {
    matching: 12,
    totalAvailable: 40,
    zero: 0,
} as const;

const PRICE_CONFIG = {
    defaultMin: 50,
    defaultCeiling: 600,
    defaultStep: 10,
    customCeiling: 400,
    customStep: 25,
    sampleCap: 250,
} as const;

const DEAL_SCORES = {
    any: DEFAULT_FILTER_STATE.minDealScore,
    fair: 6,
    good: 7.5,
    great: 8.5,
} as const;

const SAMPLE_SECTIONS: VenueSection[] = [
    {
        id: 'SEC-FLR-A',
        name: 'Floor A (Center)',
        tier: 'floor',
        svgPolygon: '360,250 640,250 660,410 340,410',
        labelPosition: { x: 500, y: 272 },
        rows: ['A', 'B', 'C'],
    },
    {
        id: 'SEC-104',
        name: 'Lower Bowl 104 (West)',
        tier: 'lower-bowl',
        svgPolygon: '140,240 320,240 320,460 120,460',
        labelPosition: { x: 230, y: 265 },
        rows: ['1', '2', '3'],
    },
];

function renderFilterBar(overrides: Partial<FilterBarProps> = {}) {
    const onFiltersChange = overrides.onFiltersChange ?? vi.fn();
    const props: FilterBarProps = {
        filters: DEFAULT_FILTER_STATE,
        sections: SAMPLE_SECTIONS,
        matchingCount: COUNTS.matching,
        totalAvailableCount: COUNTS.totalAvailable,
        onFiltersChange,
        ...overrides,
    };

    const view = render(<FilterBar {...props} />);
    return { ...view, onFiltersChange };
}

/**
 * Sets a range input's value through the native HTMLInputElement setter and
 * dispatches a bubbling change/input event so React's controlled onChange fires
 * in jsdom (which does not implement native range arrow-key stepping).
 */
function setRangeInputValue(input: HTMLInputElement, value: number) {
    const nativeSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
    )?.set;
    nativeSetter?.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('FilterBar', () => {
    it('renders an accessible landmark, heading, labeled controls, and hint description', async () => {
        renderFilterBar();

        const region = await screen.findByRole('region', {
            name: 'Seat filter controls',
        });
        expect(region).toBeInTheDocument();
        expect(
            await screen.findByRole('heading', { name: 'Filter Seats' })
        ).toBeInTheDocument();

        const slider = await screen.findByRole('slider', {
            name: /Max all-in price: No cap — Includes base ticket price, service fee, and facility charge\./i,
        });
        expect(slider).toBeInTheDocument();
        expect(
            await screen.findByRole('combobox', { name: 'Minimum deal rating' })
        ).toBeInTheDocument();
        expect(
            await screen.findByRole('combobox', { name: 'Section' })
        ).toBeInTheDocument();
        expect(
            await screen.findByRole('group', { name: 'Seat features' })
        ).toBeInTheDocument();
        expect(
            await screen.findByRole('checkbox', {
                name: 'Wheelchair accessible only',
            })
        ).toBeInTheDocument();
        expect(
            await screen.findByRole('checkbox', { name: 'Aisle seats only' })
        ).toBeInTheDocument();
    });

    it('generates distinct control IDs when multiple FilterBar instances are mounted', async () => {
        render(
            <>
                <FilterBar
                    filters={DEFAULT_FILTER_STATE}
                    sections={SAMPLE_SECTIONS}
                    matchingCount={COUNTS.matching}
                    totalAvailableCount={COUNTS.totalAvailable}
                    onFiltersChange={vi.fn()}
                />
                <FilterBar
                    filters={DEFAULT_FILTER_STATE}
                    sections={SAMPLE_SECTIONS}
                    matchingCount={COUNTS.matching}
                    totalAvailableCount={COUNTS.totalAvailable}
                    onFiltersChange={vi.fn()}
                />
            </>
        );

        const sliders = await screen.findAllByRole('slider', {
            name: /Max all-in price/i,
        });
        expect(sliders).toHaveLength(2);
        expect(sliders[0].id).not.toBe(sliders[1].id);
    });

    it('renders matching seat summary with normal styling when matches exist and alert styling when zero', async () => {
        const { rerender } = renderFilterBar({
            matchingCount: COUNTS.matching,
            totalAvailableCount: COUNTS.totalAvailable,
        });

        const summary = await screen.findByRole('status');
        expect(summary).toHaveAttribute('aria-atomic', 'true');
        expect(summary).toHaveTextContent(
            `Showing ${COUNTS.matching} of ${COUNTS.totalAvailable} available seats`
        );
        expect(summary).toHaveClass('text-slate-700');
        expect(summary).not.toHaveClass('text-red-700');

        rerender(
            <FilterBar
                filters={DEFAULT_FILTER_STATE}
                sections={SAMPLE_SECTIONS}
                matchingCount={COUNTS.zero}
                totalAvailableCount={COUNTS.totalAvailable}
                onFiltersChange={vi.fn()}
            />
        );

        expect(summary).toHaveTextContent(
            `Showing ${COUNTS.zero} of ${COUNTS.totalAvailable} available seats`
        );
        expect(summary).toHaveClass('text-red-700', 'font-semibold');
    });

    it('disables Reset filters on default state, enables when any filter is active, and resets to defaults', async () => {
        const user = userEvent.setup();
        const { rerender, onFiltersChange } = renderFilterBar({
            filters: DEFAULT_FILTER_STATE,
        });

        const resetBtn = await screen.findByRole('button', {
            name: 'Reset filters',
        });
        expect(resetBtn).toBeDisabled();

        const activeFilterState: FilterState = {
            ...DEFAULT_FILTER_STATE,
            maxAllInDollars: PRICE_CONFIG.sampleCap,
            minDealScore: DEAL_SCORES.good,
            sectionIds: ['SEC-104'],
            accessibleOnly: true,
            aisleOnly: true,
        };

        rerender(
            <FilterBar
                filters={activeFilterState}
                sections={SAMPLE_SECTIONS}
                matchingCount={COUNTS.matching}
                totalAvailableCount={COUNTS.totalAvailable}
                onFiltersChange={onFiltersChange}
            />
        );

        expect(resetBtn).toBeEnabled();
        await user.click(resetBtn);
        expect(onFiltersChange).toHaveBeenCalledTimes(1);
        expect(onFiltersChange).toHaveBeenCalledWith(DEFAULT_FILTER_STATE);
    });

    it('displays No cap by default, reflects custom ceiling/step, and updates maxAllInDollars cleanly', async () => {
        const onFiltersChange = vi.fn();
        const { rerender } = renderFilterBar({
            filters: DEFAULT_FILTER_STATE,
            onFiltersChange,
            priceCeilingMax: PRICE_CONFIG.customCeiling,
            priceStep: PRICE_CONFIG.customStep,
        });

        const slider = (await screen.findByRole('slider', {
            name: /Max all-in price: No cap/i,
        })) as HTMLInputElement;

        expect(slider).toHaveAttribute('min', String(PRICE_CONFIG.defaultMin));
        expect(slider).toHaveAttribute('max', String(PRICE_CONFIG.customCeiling));
        expect(slider).toHaveAttribute('step', String(PRICE_CONFIG.customStep));
        expect(slider).toHaveValue(String(PRICE_CONFIG.customCeiling));
        expect(slider).toHaveAttribute('aria-valuetext', 'No maximum price cap');

        setRangeInputValue(slider, PRICE_CONFIG.sampleCap);
        expect(onFiltersChange).toHaveBeenLastCalledWith({
            ...DEFAULT_FILTER_STATE,
            maxAllInDollars: PRICE_CONFIG.sampleCap,
        });

        // Controlled update reflects capped dollar display and aria-valuetext
        rerender(
            <FilterBar
                filters={{
                    ...DEFAULT_FILTER_STATE,
                    maxAllInDollars: PRICE_CONFIG.sampleCap,
                }}
                sections={SAMPLE_SECTIONS}
                matchingCount={COUNTS.matching}
                totalAvailableCount={COUNTS.totalAvailable}
                onFiltersChange={onFiltersChange}
                priceCeilingMax={PRICE_CONFIG.customCeiling}
                priceStep={PRICE_CONFIG.customStep}
            />
        );

        const cappedSlider = await screen.findByRole('slider', {
            name: new RegExp(`Max all-in price: \\$${PRICE_CONFIG.sampleCap}`, 'i'),
        });
        expect(cappedSlider).toHaveValue(String(PRICE_CONFIG.sampleCap));
        expect(cappedSlider).toHaveAttribute(
            'aria-valuetext',
            `Up to $${PRICE_CONFIG.sampleCap} all-in`
        );

        // Moving slider to ceiling clears maxAllInDollars back to null (No cap)
        setRangeInputValue(slider, PRICE_CONFIG.customCeiling);
        expect(onFiltersChange).toHaveBeenLastCalledWith({
            ...DEFAULT_FILTER_STATE,
            maxAllInDollars: null,
        });
    });

    it('renders all deal score options and updates minDealScore via user selection', async () => {
        const user = userEvent.setup();
        const { onFiltersChange } = renderFilterBar({
            filters: {
                ...DEFAULT_FILTER_STATE,
                aisleOnly: true,
            },
        });

        const minDealSelect = await screen.findByRole('combobox', {
            name: 'Minimum deal rating',
        });
        expect(minDealSelect).toHaveValue(String(DEAL_SCORES.any));

        const options = await screen.findAllByRole('option');
        expect(
            options.some((opt) => opt.textContent === 'Any deal score')
        ).toBe(true);
        expect(
            options.some((opt) => opt.textContent === '6.0+ (Fair or better)')
        ).toBe(true);
        expect(
            options.some((opt) => opt.textContent === '7.5+ (Good or better)')
        ).toBe(true);
        expect(
            options.some((opt) => opt.textContent === '8.5+ (Great deals only)')
        ).toBe(true);

        await user.selectOptions(minDealSelect, String(DEAL_SCORES.good));
        expect(onFiltersChange).toHaveBeenLastCalledWith({
            ...DEFAULT_FILTER_STATE,
            aisleOnly: true,
            minDealScore: DEAL_SCORES.good,
        });

        await user.selectOptions(minDealSelect, String(DEAL_SCORES.great));
        expect(onFiltersChange).toHaveBeenLastCalledWith({
            ...DEFAULT_FILTER_STATE,
            aisleOnly: true,
            minDealScore: DEAL_SCORES.great,
        });

        await user.selectOptions(minDealSelect, String(DEAL_SCORES.any));
        expect(onFiltersChange).toHaveBeenLastCalledWith({
            ...DEFAULT_FILTER_STATE,
            aisleOnly: true,
            minDealScore: DEAL_SCORES.any,
        });
    });

    it('renders venue sections, updates sectionIds on selection, and handles empty sections cleanly', async () => {
        const user = userEvent.setup();
        const { rerender, onFiltersChange } = renderFilterBar();

        const sectionSelect = await screen.findByRole('combobox', {
            name: 'Section',
        });
        expect(sectionSelect).toHaveValue('');

        await user.selectOptions(sectionSelect, 'SEC-104');
        expect(onFiltersChange).toHaveBeenLastCalledWith({
            ...DEFAULT_FILTER_STATE,
            sectionIds: ['SEC-104'],
        });

        rerender(
            <FilterBar
                filters={{ ...DEFAULT_FILTER_STATE, sectionIds: ['SEC-104'] }}
                sections={SAMPLE_SECTIONS}
                matchingCount={COUNTS.matching}
                totalAvailableCount={COUNTS.totalAvailable}
                onFiltersChange={onFiltersChange}
            />
        );
        expect(sectionSelect).toHaveValue('SEC-104');

        await user.selectOptions(sectionSelect, '');
        expect(onFiltersChange).toHaveBeenLastCalledWith({
            ...DEFAULT_FILTER_STATE,
            sectionIds: [],
        });

        // Empty sections list still shows 'All sections'
        rerender(
            <FilterBar
                filters={DEFAULT_FILTER_STATE}
                sections={[]}
                matchingCount={COUNTS.zero}
                totalAvailableCount={COUNTS.zero}
                onFiltersChange={onFiltersChange}
            />
        );
        expect(sectionSelect.querySelectorAll('option')).toHaveLength(1);
        expect(sectionSelect.querySelector('option')).toHaveTextContent(
            'All sections'
        );
    });

    it('toggles accessibleOnly and aisleOnly checkboxes via mouse click and keyboard Space while preserving other filters', async () => {
        const user = userEvent.setup();
        const baseFilters: FilterState = {
            ...DEFAULT_FILTER_STATE,
            sectionIds: ['SEC-FLR-A'],
        };
        const { rerender, onFiltersChange } = renderFilterBar({
            filters: baseFilters,
        });

        const accessibleCheckbox = await screen.findByRole('checkbox', {
            name: 'Wheelchair accessible only',
        });
        const aisleCheckbox = await screen.findByRole('checkbox', {
            name: 'Aisle seats only',
        });

        expect(accessibleCheckbox).not.toBeChecked();
        expect(aisleCheckbox).not.toBeChecked();

        await user.click(accessibleCheckbox);
        expect(onFiltersChange).toHaveBeenLastCalledWith({
            ...baseFilters,
            accessibleOnly: true,
        });

        // Toggle aisle via keyboard Space
        aisleCheckbox.focus();
        await user.keyboard(' ');
        expect(onFiltersChange).toHaveBeenLastCalledWith({
            ...baseFilters,
            aisleOnly: true,
        });

        // Unchecking a checked checkbox sets it back to false
        rerender(
            <FilterBar
                filters={{
                    ...baseFilters,
                    accessibleOnly: true,
                    aisleOnly: true,
                }}
                sections={SAMPLE_SECTIONS}
                matchingCount={COUNTS.matching}
                totalAvailableCount={COUNTS.totalAvailable}
                onFiltersChange={onFiltersChange}
            />
        );
        expect(accessibleCheckbox).toBeChecked();
        expect(aisleCheckbox).toBeChecked();

        await user.click(accessibleCheckbox);
        expect(onFiltersChange).toHaveBeenLastCalledWith({
            ...baseFilters,
            accessibleOnly: false,
            aisleOnly: true,
        });
    });

    it('maintains logical Tab order across all interactive filter controls', async () => {
        const user = userEvent.setup();
        renderFilterBar({
            filters: { ...DEFAULT_FILTER_STATE, aisleOnly: true },
        });

        const resetBtn = await screen.findByRole('button', {
            name: 'Reset filters',
        });
        const slider = await screen.findByRole('slider', {
            name: /Max all-in price/i,
        });
        const minDealSelect = await screen.findByRole('combobox', {
            name: 'Minimum deal rating',
        });
        const sectionSelect = await screen.findByRole('combobox', {
            name: 'Section',
        });
        const accessibleCheckbox = await screen.findByRole('checkbox', {
            name: 'Wheelchair accessible only',
        });
        const aisleCheckbox = await screen.findByRole('checkbox', {
            name: 'Aisle seats only',
        });

        await user.tab();
        expect(document.activeElement).toBe(resetBtn);
        await user.tab();
        expect(document.activeElement).toBe(slider);
        await user.tab();
        expect(document.activeElement).toBe(minDealSelect);
        await user.tab();
        expect(document.activeElement).toBe(sectionSelect);
        await user.tab();
        expect(document.activeElement).toBe(accessibleCheckbox);
        await user.tab();
        expect(document.activeElement).toBe(aisleCheckbox);
    });

    it('integrates end-to-end with live filterListings state and resets all controls cleanly', async () => {
        const user = userEvent.setup();
        const enriched = enrichListingsWithDealScores(MOCK_ARENA_EVENT.listings);
        const totalAvailable = enriched.filter((seat) => seat.isAvailable).length;

        function ConnectedFilterHarness() {
            const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTER_STATE);
            const matching = filterListings(enriched, filters);

            return (
                <FilterBar
                    filters={filters}
                    sections={MOCK_ARENA_EVENT.sections}
                    matchingCount={matching.length}
                    totalAvailableCount={totalAvailable}
                    onFiltersChange={setFilters}
                />
            );
        }

        render(<ConnectedFilterHarness />);

        const summary = await screen.findByRole('status');
        const resetBtn = await screen.findByRole('button', {
            name: 'Reset filters',
        });
        const sectionSelect = await screen.findByRole('combobox', {
            name: 'Section',
        });
        const minDealSelect = await screen.findByRole('combobox', {
            name: 'Minimum deal rating',
        });
        const accessibleCheckbox = await screen.findByRole('checkbox', {
            name: 'Wheelchair accessible only',
        });

        expect(resetBtn).toBeDisabled();
        expect(summary).toHaveTextContent(
            `Showing ${totalAvailable} of ${totalAvailable} available seats`
        );

        await user.selectOptions(sectionSelect, 'SEC-104');
        await user.selectOptions(minDealSelect, String(DEAL_SCORES.fair));
        await user.click(accessibleCheckbox);

        const expectedMatching = filterListings(enriched, {
            ...DEFAULT_FILTER_STATE,
            sectionIds: ['SEC-104'],
            minDealScore: DEAL_SCORES.fair,
            accessibleOnly: true,
        }).length;

        expect(resetBtn).toBeEnabled();
        expect(summary).toHaveTextContent(
            `Showing ${expectedMatching} of ${totalAvailable} available seats`
        );

        await user.click(resetBtn);
        expect(resetBtn).toBeDisabled();
        expect(sectionSelect).toHaveValue('');
        expect(minDealSelect).toHaveValue(String(DEAL_SCORES.any));
        expect(accessibleCheckbox).not.toBeChecked();
        expect(summary).toHaveTextContent(
            `Showing ${totalAvailable} of ${totalAvailable} available seats`
        );
    });
});
