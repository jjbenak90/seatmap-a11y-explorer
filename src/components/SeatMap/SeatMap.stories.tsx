import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { createPriceBreakdown, formatCentsToDollars } from '../../lib/dealScore';
import {
    DEFAULT_FILTER_STATE,
    type EnrichedSeatListing,
    type FilterState,
    type VenueSection,
} from '../../types/venue';
import { SeatMap } from './SeatMap';

function makeSeat(
    overrides: Partial<EnrichedSeatListing> & {
        id: string;
        x: number;
        y: number;
    }
): EnrichedSeatListing {
    const { x, y, ...rest } = overrides;
    return {
        id: rest.id,
        sectionId: rest.sectionId ?? 'SEC-FLR-A',
        sectionName: rest.sectionName ?? 'Floor A (Center)',
        row: rest.row ?? 'A',
        seatNumber: rest.seatNumber ?? 1,
        isAvailable: rest.isAvailable ?? true,
        isAccessible: rest.isAccessible ?? false,
        isAisle: rest.isAisle ?? false,
        sightlineFactor: rest.sightlineFactor ?? 0.9,
        pricing: rest.pricing ?? createPriceBreakdown(200),
        coordinates: { x, y },
        dealScore: rest.dealScore ?? 8.0,
        dealTier: rest.dealTier ?? 'good',
        dealSummary: rest.dealSummary ?? 'Deal Score 8.0/10 — solid value.',
        relativePriceRatio: rest.relativePriceRatio ?? 0.9,
    };
}

const SAMPLE_SECTIONS: VenueSection[] = [
    {
        id: 'SEC-FLR-A',
        name: 'Floor A (Center)',
        tier: 'floor',
        svgPolygon: '220,115 740,115 740,300 220,300',
        labelPosition: { x: 480, y: 105 },
        rows: ['1', '2'],
    },
    {
        id: 'SEC-104',
        name: 'Lower Bowl 104 (West)',
        tier: 'lower-bowl',
        svgPolygon: '180,345 780,345 780,540 180,540',
        labelPosition: { x: 480, y: 335 },
        rows: ['1'],
    },
];

const SAMPLE_SEATS: EnrichedSeatListing[] = [
    // Floor A - Row 1
    makeSeat({
        id: 'FLR-A-1-1',
        sectionId: 'SEC-FLR-A',
        sectionName: 'Floor A (Center)',
        row: '1',
        seatNumber: 1,
        x: 300,
        y: 165,
        isAisle: true,
        dealTier: 'great',
        dealScore: 9.4,
        pricing: createPriceBreakdown(180),
    }),
    makeSeat({
        id: 'FLR-A-1-2',
        sectionId: 'SEC-FLR-A',
        sectionName: 'Floor A (Center)',
        row: '1',
        seatNumber: 2,
        x: 390,
        y: 165,
        dealTier: 'good',
        dealScore: 8.1,
        pricing: createPriceBreakdown(210),
    }),
    makeSeat({
        id: 'FLR-A-1-3',
        sectionId: 'SEC-FLR-A',
        sectionName: 'Floor A (Center)',
        row: '1',
        seatNumber: 3,
        x: 480,
        y: 165,
        isAvailable: false,
        dealTier: 'fair',
        dealScore: 6.2,
        pricing: createPriceBreakdown(240),
    }),
    makeSeat({
        id: 'FLR-A-1-4',
        sectionId: 'SEC-FLR-A',
        sectionName: 'Floor A (Center)',
        row: '1',
        seatNumber: 4,
        x: 570,
        y: 165,
        dealTier: 'above-market',
        dealScore: 4.3,
        pricing: createPriceBreakdown(320),
    }),
    makeSeat({
        id: 'FLR-A-1-5',
        sectionId: 'SEC-FLR-A',
        sectionName: 'Floor A (Center)',
        row: '1',
        seatNumber: 5,
        x: 660,
        y: 165,
        isAisle: true,
        dealTier: 'good',
        dealScore: 7.9,
        pricing: createPriceBreakdown(215),
    }),

    // Floor A - Row 2 (includes wheelchair-accessible seats)
    makeSeat({
        id: 'FLR-A-2-1',
        sectionId: 'SEC-FLR-A',
        sectionName: 'Floor A (Center)',
        row: '2',
        seatNumber: 1,
        x: 300,
        y: 245,
        isAccessible: true,
        isAisle: true,
        dealTier: 'great',
        dealScore: 9.1,
        pricing: createPriceBreakdown(175),
    }),
    makeSeat({
        id: 'FLR-A-2-2',
        sectionId: 'SEC-FLR-A',
        sectionName: 'Floor A (Center)',
        row: '2',
        seatNumber: 2,
        x: 390,
        y: 245,
        dealTier: 'fair',
        dealScore: 6.5,
        pricing: createPriceBreakdown(225),
    }),
    makeSeat({
        id: 'FLR-A-2-3',
        sectionId: 'SEC-FLR-A',
        sectionName: 'Floor A (Center)',
        row: '2',
        seatNumber: 3,
        x: 480,
        y: 245,
        dealTier: 'great',
        dealScore: 9.0,
        pricing: createPriceBreakdown(170),
    }),
    makeSeat({
        id: 'FLR-A-2-4',
        sectionId: 'SEC-FLR-A',
        sectionName: 'Floor A (Center)',
        row: '2',
        seatNumber: 4,
        x: 570,
        y: 245,
        isAvailable: false,
        dealTier: 'good',
        dealScore: 7.5,
        pricing: createPriceBreakdown(205),
    }),
    makeSeat({
        id: 'FLR-A-2-5',
        sectionId: 'SEC-FLR-A',
        sectionName: 'Floor A (Center)',
        row: '2',
        seatNumber: 5,
        x: 660,
        y: 245,
        isAccessible: true,
        isAisle: true,
        dealTier: 'good',
        dealScore: 8.3,
        pricing: createPriceBreakdown(195),
    }),

    // Lower Bowl 104 - Row 1
    makeSeat({
        id: '104-1-1',
        sectionId: 'SEC-104',
        sectionName: 'Lower Bowl 104 (West)',
        row: '1',
        seatNumber: 1,
        x: 260,
        y: 410,
        isAisle: true,
        dealTier: 'great',
        dealScore: 9.3,
        pricing: createPriceBreakdown(125),
    }),
    makeSeat({
        id: '104-1-2',
        sectionId: 'SEC-104',
        sectionName: 'Lower Bowl 104 (West)',
        row: '1',
        seatNumber: 2,
        x: 370,
        y: 410,
        dealTier: 'good',
        dealScore: 8.2,
        pricing: createPriceBreakdown(140),
    }),
    makeSeat({
        id: '104-1-3',
        sectionId: 'SEC-104',
        sectionName: 'Lower Bowl 104 (West)',
        row: '1',
        seatNumber: 3,
        x: 480,
        y: 410,
        dealTier: 'fair',
        dealScore: 6.8,
        pricing: createPriceBreakdown(155),
    }),
    makeSeat({
        id: '104-1-4',
        sectionId: 'SEC-104',
        sectionName: 'Lower Bowl 104 (West)',
        row: '1',
        seatNumber: 4,
        x: 590,
        y: 410,
        dealTier: 'good',
        dealScore: 8.0,
        pricing: createPriceBreakdown(145),
    }),
    makeSeat({
        id: '104-1-5',
        sectionId: 'SEC-104',
        sectionName: 'Lower Bowl 104 (West)',
        row: '1',
        seatNumber: 5,
        x: 700,
        y: 410,
        isAisle: true,
        dealTier: 'above-market',
        dealScore: 4.8,
        pricing: createPriceBreakdown(210),
    }),
];

const meta: Meta<typeof SeatMap> = {
    title: 'Components/SeatMap',
    component: SeatMap,
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Accessible SVG arena seating map with roving tabindex, 2D spatial arrow-key navigation, Home/End shortcuts, and non-color visual cues (WCAG 1.4.1).',
            },
        },
    },
    args: {
        sections: SAMPLE_SECTIONS,
        seats: SAMPLE_SEATS,
        filters: DEFAULT_FILTER_STATE,
        selectedSeatId: null,
        onSelectSeat: () => { },
    },
};

export default meta;
type Story = StoryObj<typeof SeatMap>;

function InteractiveSeatMapWrapper({
    initialSelectedSeatId = null,
    filters = DEFAULT_FILTER_STATE,
}: {
    initialSelectedSeatId?: string | null;
    filters?: FilterState;
}) {
    const [selectedSeatId, setSelectedSeatId] = useState<string | null>(
        initialSelectedSeatId
    );
    const [focusedSeat, setFocusedSeat] = useState<EnrichedSeatListing | null>(
        null
    );

    const selectedSeat =
        SAMPLE_SEATS.find((seat) => seat.id === selectedSeatId) ?? null;

    return (
        <div style={{ maxWidth: '960px', margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    padding: '0.75rem 1rem',
                    marginBottom: '0.75rem',
                    backgroundColor: '#f1f5f9',
                    borderRadius: '8px',
                    fontSize: '0.875rem',
                    color: '#0f172a',
                }}
            >
                <div>
                    <strong>Focused Seat:</strong>{' '}
                    {focusedSeat
                        ? `${focusedSeat.sectionName}, Row ${focusedSeat.row}, Seat ${focusedSeat.seatNumber}`
                        : 'Tab onto map to focus first available seat'}
                </div>
                <div>
                    <strong>Selected Seat:</strong>{' '}
                    {selectedSeat
                        ? `${selectedSeat.sectionName}, Row ${selectedSeat.row}, Seat ${selectedSeat.seatNumber} (${formatCentsToDollars(selectedSeat.pricing.allInPriceCents)} all-in)`
                        : 'None'}
                </div>
            </div>

            <SeatMap
                sections={SAMPLE_SECTIONS}
                seats={SAMPLE_SEATS}
                filters={filters}
                selectedSeatId={selectedSeatId}
                onSelectSeat={(seat) =>
                    setSelectedSeatId((prev) => (prev === seat.id ? null : seat.id))
                }
                onFocusSeatChange={setFocusedSeat}
            />
        </div>
    );
}

export const DefaultInteractive: Story = {
    render: () => <InteractiveSeatMapWrapper />,
};

export const WithPreselectedSeat: Story = {
    render: () => <InteractiveSeatMapWrapper initialSelectedSeatId="FLR-A-1-1" />,
};

export const AccessibleSeatsFiltered: Story = {
    render: () => (
        <InteractiveSeatMapWrapper
            filters={{
                ...DEFAULT_FILTER_STATE,
                accessibleOnly: true,
            }}
        />
    ),
};

export const PriceCappedFilter: Story = {
    render: () => (
        <InteractiveSeatMapWrapper
            filters={{
                ...DEFAULT_FILTER_STATE,
                maxAllInDollars: 200,
            }}
        />
    ),
};

export const EmptySections: Story = {
    args: {
        sections: [],
        seats: SAMPLE_SEATS.slice(0, 5),
        filters: DEFAULT_FILTER_STATE,
        selectedSeatId: null,
    },
};