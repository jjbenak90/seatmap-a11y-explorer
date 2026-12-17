import { useCallback, useMemo, useState } from 'react';
import { FilterBar } from './components/FilterBar/FilterBar';
import { LiveRegion } from './components/LiveRegion/LiveRegion';
import { SeatDetailsPanel } from './components/SeatDetailsPanel/SeatDetailsPanel';
import { SeatMap } from './components/SeatMap/SeatMap';
import { MOCK_ARENA_EVENT } from './data/mockVenueEvents';
import { useLiveAnnouncement } from './hooks/useLiveAnnouncement';
import {
    enrichListingsWithDealScores,
    formatCentsToDollars,
} from './lib/dealScore';
import { filterListings, hasActiveFilters } from './lib/filters';
import {
    DEFAULT_FILTER_STATE,
    type EnrichedSeatListing,
    type FilterState,
    type VenueEvent,
} from './types/venue';

export interface AppProps {
    event?: VenueEvent;
    initialFilters?: FilterState;
    initialSelectedSeatId?: string | null;
}

export function App({
    event = MOCK_ARENA_EVENT,
    initialFilters = DEFAULT_FILTER_STATE,
    initialSelectedSeatId = null,
}: AppProps) {
    const enrichedSeats = useMemo(
        () => enrichListingsWithDealScores(event.listings),
        [event.listings]
    );
    const totalAvailableCount = useMemo(
        () => enrichedSeats.filter((seat) => seat.isAvailable).length,
        [enrichedSeats]
    );

    const [filters, setFilters] = useState<FilterState>(initialFilters);
    const [selectedSeatId, setSelectedSeatId] = useState<string | null>(
        initialSelectedSeatId
    );
    const [confirmedSeat, setConfirmedSeat] =
        useState<EnrichedSeatListing | null>(null);

    const {
        politeMessage,
        assertiveMessage,
        announce,
        announceFilterResults,
        announceSeatSelection,
        clearAnnouncements,
    } = useLiveAnnouncement();

    const matchingSeats = useMemo(
        () => filterListings(enrichedSeats, filters),
        [enrichedSeats, filters]
    );

    const selectedSeat = useMemo(
        () => enrichedSeats.find((seat) => seat.id === selectedSeatId) ?? null,
        [enrichedSeats, selectedSeatId]
    );

    const handleFiltersChange = useCallback(
        (nextFilters: FilterState) => {
            setFilters(nextFilters);
            const nextMatching = filterListings(enrichedSeats, nextFilters);

            if (
                selectedSeatId &&
                !nextMatching.some((seat) => seat.id === selectedSeatId)
            ) {
                setSelectedSeatId(null);
                setConfirmedSeat(null);
            }

            // FilterBar owns the polite match-count status summary; only push
            // urgent zero-match alerts into LiveRegion to avoid double speech.
            if (nextMatching.length === 0) {
                announceFilterResults({
                    matchingCount: 0,
                    totalAvailableCount,
                    hasActiveFilters: hasActiveFilters(nextFilters),
                });
            } else {
                clearAnnouncements();
            }
        },
        [
            announceFilterResults,
            clearAnnouncements,
            enrichedSeats,
            selectedSeatId,
            totalAvailableCount,
        ]
    );

    const handleSelectSeat = useCallback(
        (seat: EnrichedSeatListing) => {
            const nextSeat = selectedSeatId === seat.id ? null : seat;
            setSelectedSeatId(nextSeat?.id ?? null);
            setConfirmedSeat(null);
            announceSeatSelection(nextSeat);
        },
        [announceSeatSelection, selectedSeatId]
    );

    const handleClearSelection = useCallback(() => {
        setSelectedSeatId(null);
        setConfirmedSeat(null);
        announceSeatSelection(null);
    }, [announceSeatSelection]);

    const handleConfirmSeat = useCallback(
        (seat: EnrichedSeatListing) => {
            setConfirmedSeat(seat);
            announce(
                `Confirmed ${seat.sectionName}, Row ${seat.row}, Seat ${seat.seatNumber} for ${formatCentsToDollars(seat.pricing.allInPriceCents)} all-in.`,
                'polite'
            );
        },
        [announce]
    );

    return (
        <div className="min-h-screen bg-slate-100 text-slate-900">
            <header className="border-b border-slate-300 bg-white">
                <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
                    <h1 className="m-0 text-xl font-bold text-slate-900">
                        {event.title}
                    </h1>
                    <p className="mt-1 mb-0 text-sm text-slate-700">
                        {event.venueName} · {event.city}
                    </p>
                </div>
            </header>

            <main className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6">
                <FilterBar
                    filters={filters}
                    sections={event.sections}
                    matchingCount={matchingSeats.length}
                    totalAvailableCount={totalAvailableCount}
                    onFiltersChange={handleFiltersChange}
                />

                {confirmedSeat ? (
                    <p
                        role="status"
                        aria-atomic="true"
                        data-testid="seat-confirmation-banner"
                        className="m-0 rounded-md border border-green-700 bg-green-50 px-4 py-2.5 text-sm font-semibold text-green-900"
                    >
                        {`Confirmed: ${confirmedSeat.sectionName}, Row ${confirmedSeat.row}, Seat ${confirmedSeat.seatNumber} (${formatCentsToDollars(confirmedSeat.pricing.allInPriceCents)} all-in)`}
                    </p>
                ) : null}

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
                    <SeatMap
                        sections={event.sections}
                        seats={enrichedSeats}
                        filters={filters}
                        selectedSeatId={selectedSeatId}
                        onSelectSeat={handleSelectSeat}
                        viewBoxWidth={event.viewBox.width}
                        viewBoxHeight={event.viewBox.height}
                    />

                    <SeatDetailsPanel
                        selectedSeat={selectedSeat}
                        onClearSelection={handleClearSelection}
                        onConfirmSeat={handleConfirmSeat}
                    />
                </div>
            </main>

            <LiveRegion
                politeMessage={politeMessage}
                assertiveMessage={assertiveMessage}
            />
        </div>
    );
}

export default App;