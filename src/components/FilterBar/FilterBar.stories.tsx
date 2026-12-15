import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { MOCK_ARENA_EVENT } from '../../data/mockVenueEvents';
import { useLiveAnnouncement } from '../../hooks/useLiveAnnouncement';
import {
    enrichListingsWithDealScores,
    formatCentsToDollars,
} from '../../lib/dealScore';
import { filterListings, hasActiveFilters } from '../../lib/filters';
import { DEFAULT_FILTER_STATE, type FilterState } from '../../types/venue';
import { LiveRegion } from '../LiveRegion/LiveRegion';
import { FilterBar } from './FilterBar';

const ENRICHED_LISTINGS = enrichListingsWithDealScores(MOCK_ARENA_EVENT.listings);
const TOTAL_AVAILABLE_SEATS = ENRICHED_LISTINGS.filter(
    (seat) => seat.isAvailable
).length;
const MAX_PREVIEW_SEATS = 8;

const ACTIVE_DEMO_FILTERS: FilterState = {
    ...DEFAULT_FILTER_STATE,
    maxAllInDollars: 250,
    minDealScore: 7.5,
    sectionIds: ['SEC-104'],
    aisleOnly: true,
};

const ZERO_MATCH_DEMO_FILTERS: FilterState = {
    ...DEFAULT_FILTER_STATE,
    maxAllInDollars: 60,
    minDealScore: 8.5,
    accessibleOnly: true,
};

const CUSTOM_PRICE_RANGE = {
    ceilingMax: 400,
    step: 25,
    initialCap: 225,
} as const;

interface InteractiveFilterBarProps {
    initialFilters?: FilterState;
    priceCeilingMax?: number;
    priceStep?: number;
}

function InteractiveFilterBarWrapper({
    initialFilters = DEFAULT_FILTER_STATE,
    priceCeilingMax,
    priceStep,
}: InteractiveFilterBarProps) {
    const [filters, setFilters] = useState<FilterState>(initialFilters);
    const {
        politeMessage,
        assertiveMessage,
        announceFilterResults,
        clearAnnouncements,
    } = useLiveAnnouncement();

    const matchingSeats = filterListings(ENRICHED_LISTINGS, filters);

    const handleFiltersChange = (nextFilters: FilterState) => {
        setFilters(nextFilters);
        const nextMatching = filterListings(ENRICHED_LISTINGS, nextFilters);
        // FilterBar's own role="status" summary handles polite count updates;
        // only use LiveRegion for urgent zero-match assertive alerts to avoid double speech.
        if (nextMatching.length === 0) {
            announceFilterResults({
                matchingCount: 0,
                totalAvailableCount: TOTAL_AVAILABLE_SEATS,
                hasActiveFilters: hasActiveFilters(nextFilters),
            });
        } else {
            clearAnnouncements();
        }
    };

    const previewSeats = matchingSeats.slice(0, MAX_PREVIEW_SEATS);
    const remainingCount = matchingSeats.length - previewSeats.length;

    return (
        <div className="mx-auto flex max-w-4xl flex-col gap-3 font-sans">
            <FilterBar
                filters={filters}
                sections={MOCK_ARENA_EVENT.sections}
                matchingCount={matchingSeats.length}
                totalAvailableCount={TOTAL_AVAILABLE_SEATS}
                onFiltersChange={handleFiltersChange}
                priceCeilingMax={priceCeilingMax}
                priceStep={priceStep}
            />
            <div
                aria-hidden="true"
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700"
            >
                <div className="mb-1.5 font-semibold text-slate-900">
                    Matching seats preview
                </div>
                {previewSeats.length === 0 ? (
                    <p className="m-0 text-slate-500">No matching seats.</p>
                ) : (
                    <div className="flex flex-wrap gap-1.5">
                        {previewSeats.map((seat) => (
                            <span
                                key={seat.id}
                                className="rounded bg-white px-2 py-0.5 border border-slate-200 text-slate-800"
                            >
                                {seat.sectionName} · Row {seat.row} Seat {seat.seatNumber} (
                                {formatCentsToDollars(seat.pricing.allInPriceCents)})
                            </span>
                        ))}
                        {remainingCount > 0 ? (
                            <span className="px-1 py-0.5 text-slate-500">
                                +{remainingCount} more
                            </span>
                        ) : null}
                    </div>
                )}
            </div>
            <LiveRegion
                politeMessage={politeMessage}
                assertiveMessage={assertiveMessage}
            />
        </div>
    );
}

const meta: Meta<typeof FilterBar> = {
    title: 'Components/FilterBar',
    component: FilterBar,
    parameters: {
        layout: 'padded',
    },
    args: {
        filters: DEFAULT_FILTER_STATE,
        sections: MOCK_ARENA_EVENT.sections,
        matchingCount: TOTAL_AVAILABLE_SEATS,
        totalAvailableCount: TOTAL_AVAILABLE_SEATS,
        onFiltersChange: () => { },
    },
};

export default meta;
type Story = StoryObj<typeof FilterBar>;

export const DefaultInteractive: Story = {
    render: () => <InteractiveFilterBarWrapper />,
};

export const ActiveFilters: Story = {
    render: () => (
        <InteractiveFilterBarWrapper initialFilters={ACTIVE_DEMO_FILTERS} />
    ),
};

export const ZeroMatches: Story = {
    render: () => (
        <InteractiveFilterBarWrapper initialFilters={ZERO_MATCH_DEMO_FILTERS} />
    ),
};

export const CustomPriceRange: Story = {
    render: () => (
        <InteractiveFilterBarWrapper
            initialFilters={{
                ...DEFAULT_FILTER_STATE,
                maxAllInDollars: CUSTOM_PRICE_RANGE.initialCap,
            }}
            priceCeilingMax={CUSTOM_PRICE_RANGE.ceilingMax}
            priceStep={CUSTOM_PRICE_RANGE.step}
        />
    ),
};
