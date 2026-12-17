import { useId } from 'react';
import { hasActiveFilters } from '../../lib/filters';
import {
    DEFAULT_FILTER_STATE,
    type FilterState,
    type VenueSection,
} from '../../types/venue';

export interface FilterBarProps {
    /** Current active filter criteria */
    filters: FilterState;
    /** Available venue sections for the section dropdown */
    sections: VenueSection[];
    /** Number of available seats matching the current filters */
    matchingCount: number;
    /** Total number of available seats before filtering */
    totalAvailableCount: number;
    /** Called whenever any filter control updates */
    onFiltersChange: (nextFilters: FilterState) => void;
    /** Optional upper bound for the max all-in price slider/input */
    priceCeilingMax?: number;
    /** Optional step increment for the max all-in price control */
    priceStep?: number;
}

const DEFAULT_PRICE_CEILING_MAX = 600;
const DEFAULT_PRICE_STEP = 10;
const MIN_PRICE_SLIDER_DOLLARS = 50;

const DEAL_SCORE_OPTIONS: Array<{ value: number; label: string }> = [
    { value: DEFAULT_FILTER_STATE.minDealScore, label: 'Any deal score' },
    { value: 6, label: '6.0+ (Fair or better)' },
    { value: 7.5, label: '7.5+ (Good or better)' },
    { value: 8.5, label: '8.5+ (Great deals only)' },
];

const SELECT_CLASSES =
    'rounded-md border border-slate-400 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600';

export function FilterBar({
    filters,
    sections,
    matchingCount,
    totalAvailableCount,
    onFiltersChange,
    priceCeilingMax = DEFAULT_PRICE_CEILING_MAX,
    priceStep = DEFAULT_PRICE_STEP,
}: FilterBarProps) {
    const baseId = useId();
    const maxPriceId = `${baseId}-max-price`;
    const minDealId = `${baseId}-min-deal`;
    const sectionSelectId = `${baseId}-section`;
    const accessibleId = `${baseId}-accessible`;
    const aisleId = `${baseId}-aisle`;

    const isFiltered = hasActiveFilters(filters);
    const effectiveMaxPrice = filters.maxAllInDollars ?? priceCeilingMax;

    const handleMaxPriceChange = (rawValue: string) => {
        const parsed = Number(rawValue);
        if (!Number.isFinite(parsed) || parsed >= priceCeilingMax) {
            onFiltersChange({
                ...filters,
                maxAllInDollars: null,
            });
            return;
        }

        onFiltersChange({
            ...filters,
            maxAllInDollars: Math.max(0, parsed),
        });
    };

    const handleMinDealChange = (rawValue: string) => {
        const parsed = Number(rawValue);
        onFiltersChange({
            ...filters,
            minDealScore: Number.isFinite(parsed)
                ? parsed
                : DEFAULT_FILTER_STATE.minDealScore,
        });
    };

    const handleSectionChange = (sectionId: string) => {
        onFiltersChange({
            ...filters,
            sectionIds: sectionId === '' ? [] : [sectionId],
        });
    };

    const handleReset = () => {
        onFiltersChange({ ...DEFAULT_FILTER_STATE });
    };

    const summaryToneClass =
        matchingCount === 0
            ? 'font-semibold text-red-700'
            : 'font-normal text-slate-700';

    return (
        <section
            aria-label="Seat filter controls"
            data-testid="filter-bar"
            className="flex flex-col gap-3.5 rounded-lg border border-slate-300 bg-white p-4"
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="m-0 text-base font-bold text-slate-900">
                        Filter Seats
                    </h2>
                    <p
                        role="status"
                        aria-atomic="true"
                        data-testid="filter-match-summary"
                        className={`mt-0.5 text-sm ${summaryToneClass}`}
                    >
                        {`Showing ${matchingCount} of ${totalAvailableCount} available seats`}
                    </p>
                </div>

                <button
                    type="button"
                    data-testid="filter-reset-button"
                    onClick={handleReset}
                    disabled={!isFiltered}
                    className="cursor-pointer rounded-md border border-slate-400 bg-slate-50 px-3.5 py-1.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 disabled:hover:bg-slate-100"
                >
                    Reset filters
                </button>
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] items-end gap-3.5">
                {/* Max All-In Price Control */}
                <div className="flex flex-col gap-1">
                    <label
                        htmlFor={maxPriceId}
                        className="text-sm font-semibold text-slate-900"
                    >
                        Max all-in price:{' '}
                        <span data-testid="filter-max-price-value">
                            {filters.maxAllInDollars === null
                                ? 'No cap'
                                : `$${filters.maxAllInDollars}`}
                        </span>
                    </label>
                    <input
                        id={maxPriceId}
                        data-testid="filter-max-price-input"
                        type="range"
                        min={MIN_PRICE_SLIDER_DOLLARS}
                        max={priceCeilingMax}
                        step={priceStep}
                        value={effectiveMaxPrice}
                        aria-label="Max all-in price — Includes base ticket price, service fee, and facility charge."
                        aria-valuetext={
                            filters.maxAllInDollars === null
                                ? 'No maximum price cap'
                                : `Up to $${filters.maxAllInDollars} all-in`
                        }
                        onChange={(event) =>
                            handleMaxPriceChange(event.target.value)
                        }
                        className="w-full cursor-pointer accent-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                    />
                    <span aria-hidden="true" className="text-xs text-slate-600">
                        Includes base ticket price, service fee, and facility
                        charge.
                    </span>
                </div>

                {/* Minimum Deal Score */}
                <div className="flex flex-col gap-1">
                    <label
                        htmlFor={minDealId}
                        className="text-sm font-semibold text-slate-900"
                    >
                        Minimum deal rating
                    </label>
                    <select
                        id={minDealId}
                        data-testid="filter-min-deal-select"
                        value={String(filters.minDealScore)}
                        onChange={(event) =>
                            handleMinDealChange(event.target.value)
                        }
                        className={SELECT_CLASSES}
                    >
                        {DEAL_SCORE_OPTIONS.map((option) => (
                            <option
                                key={option.value}
                                value={String(option.value)}
                            >
                                {option.label}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Section Filter */}
                <div className="flex flex-col gap-1">
                    <label
                        htmlFor={sectionSelectId}
                        className="text-sm font-semibold text-slate-900"
                    >
                        Section
                    </label>
                    <select
                        id={sectionSelectId}
                        data-testid="filter-section-select"
                        value={filters.sectionIds[0] ?? ''}
                        onChange={(event) =>
                            handleSectionChange(event.target.value)
                        }
                        className={SELECT_CLASSES}
                    >
                        <option value="">All sections</option>
                        {sections.map((section) => (
                            <option key={section.id} value={section.id}>
                                {section.name}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Seating Attribute Checkboxes */}
                <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
                    <legend className="mb-1 text-sm font-semibold text-slate-900">
                        Seat features
                    </legend>

                    <label
                        htmlFor={accessibleId}
                        className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-900"
                    >
                        <input
                            id={accessibleId}
                            data-testid="filter-accessible-checkbox"
                            type="checkbox"
                            checked={filters.accessibleOnly}
                            onChange={(event) =>
                                onFiltersChange({
                                    ...filters,
                                    accessibleOnly: event.target.checked,
                                })
                            }
                            className="h-4 w-4 cursor-pointer accent-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                        />
                        Wheelchair accessible only
                    </label>

                    <label
                        htmlFor={aisleId}
                        className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-900"
                    >
                        <input
                            id={aisleId}
                            data-testid="filter-aisle-checkbox"
                            type="checkbox"
                            checked={filters.aisleOnly}
                            onChange={(event) =>
                                onFiltersChange({
                                    ...filters,
                                    aisleOnly: event.target.checked,
                                })
                            }
                            className="h-4 w-4 cursor-pointer accent-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                        />
                        Aisle seats only
                    </label>
                </fieldset>
            </div>
        </section>
    );
}
