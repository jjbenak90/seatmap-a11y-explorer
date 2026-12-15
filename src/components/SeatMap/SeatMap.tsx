import { useMemo, useState } from 'react';
import { useSeatMapNavigation } from '../../hooks/useSeatMapNavigation';
import { formatCentsToDollars } from '../../lib/dealScore';
import { getSeatStatus } from '../../lib/filters';
import type {
    DealTier,
    EnrichedSeatListing,
    FilterState,
    SeatStatus,
    VenueSection,
} from '../../types/venue';

export interface SeatMapProps {
    /** Venue section polygons / labels for spatial context */
    sections: VenueSection[];
    /** Enriched seats with coordinates, pricing breakdown, and deal score */
    seats: EnrichedSeatListing[];
    /** Current filter state */
    filters: FilterState;
    /** Currently selected seat ID (if any) */
    selectedSeatId: string | null;
    /** Called when a user selects or toggles a seat via click or Enter/Space */
    onSelectSeat: (seat: EnrichedSeatListing) => void;
    /** Optional callback fired whenever roving focus moves */
    onFocusSeatChange?: (seat: EnrichedSeatListing | null) => void;
    /** SVG viewBox dimensions */
    viewBoxWidth?: number;
    viewBoxHeight?: number;
    /** Accessible label for the interactive seat-map region */
    ariaLabel?: string;
}

const DEAL_TIER_LABEL: Record<DealTier, string> = {
    great: 'Great deal',
    good: 'Good deal',
    fair: 'Fair price',
    'above-market': 'Above median price',
};

const STATUS_LABEL: Record<SeatStatus, string> = {
    available: 'Available',
    sold: 'Sold',
    'filtered-out': 'Filtered out',
};

export function buildSeatAriaLabel(
    seat: EnrichedSeatListing,
    status: SeatStatus,
    isSelected: boolean
): string {
    const allInPrice = formatCentsToDollars(seat.pricing.allInPriceCents);
    const attributes: string[] = [];

    if (seat.isAccessible) {
        attributes.push('Wheelchair accessible');
    }
    if (seat.isAisle) {
        attributes.push('Aisle seat');
    }

    const parts = [
        `${seat.sectionName}, Row ${seat.row}, Seat ${seat.seatNumber}`,
        STATUS_LABEL[status],
        isSelected ? 'Selected' : null,
        `${allInPrice} all-in`,
        `${DEAL_TIER_LABEL[seat.dealTier]} (${seat.dealScore.toFixed(1)} out of 10)`,
        ...attributes,
    ].filter(Boolean);

    return `${parts.join(', ')}.`;
}

function getSeatFill(
    status: SeatStatus,
    dealTier: DealTier,
    isSelected: boolean
): string {
    if (isSelected) {
        return '#1d4ed8';
    }
    if (status === 'sold') {
        return '#94a3b8';
    }
    if (status === 'filtered-out') {
        return '#e2e8f0';
    }

    switch (dealTier) {
        case 'great':
            return '#15803d';
        case 'good':
            return '#0f766e';
        case 'fair':
            return '#b45309';
        case 'above-market':
            return '#7c2d12';
    }
}

export function SeatMap({
    sections,
    seats,
    filters,
    selectedSeatId,
    onSelectSeat,
    onFocusSeatChange,
    viewBoxWidth = 960,
    viewBoxHeight = 640,
    ariaLabel = 'Interactive arena seating map. Use arrow keys to move between seats, Home or End to jump to first or last seat, and Enter or Space to select.',
}: SeatMapProps) {
    const [focusedSeatId, setFocusedSeatId] = useState<string | null>(null);

    const {
        activeSeatId,
        focusSeat,
        getSeatTabIndex,
        registerSeatElement,
        handleSeatKeyDown,
        handleMapKeyDown,
    } = useSeatMapNavigation({
        seats,
        filters,
        selectedSeatId,
        onSelectSeat,
        onFocusSeatChange,
        selectableOnly: true,
    });

    const seatStatuses = useMemo(() => {
        const map = new Map<string, SeatStatus>();
        for (const seat of seats) {
            map.set(seat.id, getSeatStatus(seat, filters));
        }
        return map;
    }, [seats, filters]);

    return (
        <div
            className="seatmap-container"
            data-testid="seatmap-container"
            onKeyDown={handleMapKeyDown}
        >
            <svg
                role="application"
                aria-roledescription="seat map"
                aria-label={ariaLabel}
                viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
                width="100%"
                height="auto"
                data-testid="seatmap-svg"
                style={{
                    display: 'block',
                    maxWidth: '100%',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                }}
            >
                {/* Stage / Performance Deck Reference */}
                <g aria-hidden="true">
                    <rect
                        x={viewBoxWidth * 0.25}
                        y={28}
                        width={viewBoxWidth * 0.5}
                        height={44}
                        rx={8}
                        fill="#1e293b"
                    />
                    <text
                        x={viewBoxWidth * 0.5}
                        y={55}
                        textAnchor="middle"
                        fill="#f8fafc"
                        fontSize="14"
                        fontWeight="700"
                        letterSpacing="0.08em"
                    >
                        STAGE
                    </text>
                </g>

                {/* Section Boundaries & Labels */}
                <g aria-hidden="true">
                    {sections.map((section) => (
                        <g key={section.id} data-testid={`section-layer-${section.id}`}>
                            {section.svgPolygon ? (
                                <polygon
                                    points={section.svgPolygon}
                                    fill="#ffffff"
                                    stroke="#cbd5e1"
                                    strokeWidth={1.5}
                                />
                            ) : null}
                            {section.labelPosition ? (
                                <text
                                    x={section.labelPosition.x}
                                    y={section.labelPosition.y}
                                    textAnchor="middle"
                                    fill="#334155"
                                    fontSize="12"
                                    fontWeight="600"
                                >
                                    {section.name}
                                </text>
                            ) : null}
                        </g>
                    ))}
                </g>

                {/* Interactive Seat Nodes */}
                <g>
                    {seats.map((seat) => {
                        const status = seatStatuses.get(seat.id) ?? 'available';
                        const isAvailable = status === 'available';
                        const isSelected = selectedSeatId === seat.id;
                        const isDomFocused = focusedSeatId === seat.id;
                        const tabIndex = getSeatTabIndex(seat.id);
                        const seatLabel = buildSeatAriaLabel(seat, status, isSelected);
                        const fill = getSeatFill(status, seat.dealTier, isSelected);

                        const handleActivate = () => {
                            if (!isAvailable) {
                                return;
                            }
                            focusSeat(seat.id);
                            onSelectSeat(seat);
                        };

                        return (
                            <g
                                key={seat.id}
                                ref={registerSeatElement(seat.id)}
                                transform={`translate(${seat.coordinates.x}, ${seat.coordinates.y})`}
                                role="button"
                                tabIndex={tabIndex}
                                aria-label={seatLabel}
                                aria-pressed={isSelected}
                                aria-disabled={!isAvailable}
                                data-testid={`seat-node-${seat.id}`}
                                data-seat-status={status}
                                data-deal-tier={seat.dealTier}
                                onMouseDown={(event) => {
                                    if (!isAvailable) {
                                        event.preventDefault();
                                    }
                                }}
                                onClick={handleActivate}
                                onFocus={() => {
                                    if (!isAvailable) {
                                        return;
                                    }
                                    setFocusedSeatId(seat.id);
                                    if (activeSeatId !== seat.id) {
                                        focusSeat(seat.id);
                                    } else {
                                        onFocusSeatChange?.(seat);
                                    }
                                }}
                                onBlur={() => {
                                    setFocusedSeatId((prev) =>
                                        prev === seat.id ? null : prev
                                    );
                                }}
                                onKeyDown={(event) => handleSeatKeyDown(seat, event)}
                                style={{
                                    cursor: isAvailable ? 'pointer' : 'not-allowed',
                                    outline: 'none',
                                }}
                            >
                                {/* High-contrast visible focus ring (shown only while an available seat has DOM focus) */}
                                {isDomFocused ? (
                                    <g data-testid="seat-focus-ring" aria-hidden="true">
                                        {seat.isAccessible ? (
                                            <>
                                                <rect
                                                    x={-14}
                                                    y={-14}
                                                    width={28}
                                                    height={28}
                                                    rx={7}
                                                    fill="none"
                                                    stroke="#ffffff"
                                                    strokeWidth={5}
                                                />
                                                <rect
                                                    x={-14}
                                                    y={-14}
                                                    width={28}
                                                    height={28}
                                                    rx={7}
                                                    fill="none"
                                                    stroke="#2563eb"
                                                    strokeWidth={3}
                                                />
                                            </>
                                        ) : (
                                            <>
                                                <circle
                                                    cx={0}
                                                    cy={0}
                                                    r={15}
                                                    fill="none"
                                                    stroke="#ffffff"
                                                    strokeWidth={5}
                                                />
                                                <circle
                                                    cx={0}
                                                    cy={0}
                                                    r={15}
                                                    fill="none"
                                                    stroke="#2563eb"
                                                    strokeWidth={3}
                                                />
                                            </>
                                        )}
                                    </g>
                                ) : null}

                                {/* Accessible seats render as rounded squares; standard seats as circles */}
                                {seat.isAccessible ? (
                                    <rect
                                        x={-9}
                                        y={-9}
                                        width={18}
                                        height={18}
                                        rx={4}
                                        fill={fill}
                                        stroke={isSelected ? '#ffffff' : '#0f172a'}
                                        strokeWidth={isSelected ? 2 : 1}
                                        opacity={status === 'filtered-out' ? 0.45 : 1}
                                    />
                                ) : (
                                    <circle
                                        cx={0}
                                        cy={0}
                                        r={9}
                                        fill={fill}
                                        stroke={isSelected ? '#ffffff' : '#0f172a'}
                                        strokeWidth={isSelected ? 2 : 1}
                                        opacity={status === 'filtered-out' ? 0.45 : 1}
                                    />
                                )}

                                {/* Non-color visual cues: checkmark for selected, X for sold, dot for great deal */}
                                {isSelected ? (
                                    <text
                                        x={0}
                                        y={4}
                                        textAnchor="middle"
                                        fill="#ffffff"
                                        fontSize="11"
                                        fontWeight="700"
                                        pointerEvents="none"
                                        aria-hidden="true"
                                    >
                                        ✓
                                    </text>
                                ) : status === 'sold' ? (
                                    <text
                                        x={0}
                                        y={4}
                                        textAnchor="middle"
                                        fill="#1e293b"
                                        fontSize="10"
                                        fontWeight="700"
                                        pointerEvents="none"
                                        aria-hidden="true"
                                    >
                                        ×
                                    </text>
                                ) : isAvailable && seat.dealTier === 'great' ? (
                                    <circle
                                        cx={0}
                                        cy={0}
                                        r={2.5}
                                        fill="#ffffff"
                                        pointerEvents="none"
                                        aria-hidden="true"
                                    />
                                ) : null}
                            </g>
                        );
                    })}
                </g>
            </svg>
        </div>
    );
}