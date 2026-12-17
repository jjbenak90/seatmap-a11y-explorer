import { useCallback, useMemo, useRef, useState, type MouseEvent } from 'react';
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
    const [focusedSeatId, setFocusedSeatId] = useState<string | null>(null);
    const seatMapSectionRef = useRef<HTMLElement | null>(null);

    const {
        politeMessage,
        assertiveMessage,
        announce,
        announceFilterResults,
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

    const displayedSeat = useMemo(() => {
        const activeId = focusedSeatId ?? selectedSeatId;
        return enrichedSeats.find((seat) => seat.id === activeId) ?? null;
    }, [enrichedSeats, focusedSeatId, selectedSeatId]);

            const announceSelection = useCallback(
                (seat: EnrichedSeatListing | null) => {
                    if (!seat) {
                        announce('Seat selection cleared.', 'polite');
                        return;
                    }
                    announce(
                        `Selected ${seat.sectionName}, Row ${seat.row}, Seat ${seat.seatNumber} for ${formatCentsToDollars(seat.pricing.allInPriceCents)} all-in.`,
                        'polite'
                    );
                },
                [announce]
            );

            const handleFocusSeatChange = useCallback(
                (seat: EnrichedSeatListing | null) => {
                    if (!seat) {
                        setFocusedSeatId(null);
                        return;
                    }
                    const mapSection = seatMapSectionRef.current;
                    if (
                        typeof document !== 'undefined' &&
                        mapSection &&
                        mapSection.contains(document.activeElement)
                    ) {
                        setFocusedSeatId(seat.id);
                    }
                },
                []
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
                    }

                    if (
                        focusedSeatId &&
                        !nextMatching.some((seat) => seat.id === focusedSeatId)
                    ) {
                        setFocusedSeatId(null);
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
                    focusedSeatId,
                    selectedSeatId,
                    totalAvailableCount,
                ]
            );

            const handleToggleSeatOnMap = useCallback(
                (seat: EnrichedSeatListing) => {
                    if (selectedSeatId === seat.id) {
                        setSelectedSeatId(null);
                        announceSelection(null);
                        return;
                    }
                    setSelectedSeatId(seat.id);
                    setFocusedSeatId(seat.id);
                    announceSelection(seat);
                },
                [announceSelection, selectedSeatId]
            );

            const handleSelectSeatFromPanel = useCallback(
                (seat: EnrichedSeatListing) => {
                    setSelectedSeatId(seat.id);
                    setFocusedSeatId(seat.id);
                    announceSelection(seat);
                },
                [announceSelection]
            );

            const handleClearSelection = useCallback(() => {
                setSelectedSeatId(null);
                setFocusedSeatId(null);
            announceSelection(null);
        }, [announceSelection]);

    const handleSkipToMap = useCallback(
        (event: MouseEvent<HTMLAnchorElement>) => {
            event.preventDefault();
            const mapSection = seatMapSectionRef.current;
            if (!mapSection) {
                return;
            }
            mapSection.scrollIntoView?.({ block: 'nearest' });
            const activeSeat = mapSection.querySelector<Element>(
                '[tabindex="0"]'
            ) as
                (Element & { focus?: (options?: FocusOptions) => void }) | null;
            if (activeSeat?.focus) {
                activeSeat.focus({ preventScroll: true });
            } else {
                mapSection.focus();
            }
        },
        []
    );

    return (
        <div className="min-h-screen bg-slate-100 text-slate-900">
            <a
                href="#arena-seat-map"
                onClick={handleSkipToMap}
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-blue-700 focus:px-4 focus:py-2 focus:font-bold focus:text-white focus:shadow-md focus:outline-2 focus:outline-offset-2 focus:outline-blue-300"
            >
                Skip to interactive seat map
            </a>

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

                {selectedSeat ? (
                    <p
                        data-testid="seat-confirmation-banner"
                        className="m-0 rounded-md border border-green-700 bg-green-50 px-4 py-2.5 text-sm font-semibold text-green-900"
                    >
                        {`Selected: ${selectedSeat.sectionName}, Row ${selectedSeat.row}, Seat ${selectedSeat.seatNumber} (${formatCentsToDollars(selectedSeat.pricing.allInPriceCents)} all-in)`}
                    </p>
                ) : null}

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
                    <section
                        ref={seatMapSectionRef}
                        id="arena-seat-map"
                        tabIndex={-1}
                        aria-label="Arena seating chart"
                        className="outline-none"
                    >
                        <SeatMap
                            sections={event.sections}
                            seats={enrichedSeats}
                            filters={filters}
                            selectedSeatId={selectedSeatId}
                            onSelectSeat={handleToggleSeatOnMap}
                            onFocusSeatChange={handleFocusSeatChange}
                            viewBoxWidth={event.viewBox.width}
                            viewBoxHeight={event.viewBox.height}
                        />
                    </section>

                    <SeatDetailsPanel
                        selectedSeat={displayedSeat}
                        onClearSelection={handleClearSelection}
                        onConfirmSeat={handleSelectSeatFromPanel}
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
