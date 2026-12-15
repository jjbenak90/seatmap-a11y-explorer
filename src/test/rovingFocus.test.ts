import { describe, expect, it } from 'vitest';
import { MOCK_ARENA_EVENT } from '../data/mockVenueEvents';
import { enrichListingsWithDealScores } from '../lib/dealScore';
import {
    getNextFocusedSeatId,
    isSeatNavigationKey,
    sortSeatsInReadingOrder,
} from '../lib/rovingFocus';
import {
    DEFAULT_FILTER_STATE,
    type EnrichedSeatListing,
    type FilterState,
    type PriceBreakdown,
} from '../types/venue';

const DEFAULT_SEAT_FIXTURE = {
    seatNumber: 1,
    sightlineFactor: 0.85,
    pricing: {
        basePriceCents: 10000,
        feesCents: 2300,
        allInPriceCents: 12300,
    } satisfies PriceBreakdown,
    dealScore: 7.5,
    relativePriceRatio: 1.0,
} as const;

const PRICING_FIXTURES = {
    sold: {
        basePriceCents: 9000,
        feesCents: 2000,
        allInPriceCents: 11000,
    } satisfies PriceBreakdown,
    expensive: {
        basePriceCents: 50000,
        feesCents: 9000,
        allInPriceCents: 59000,
    } satisfies PriceBreakdown,
    cheap: {
        basePriceCents: 8000,
        feesCents: 1900,
        allInPriceCents: 9900,
    } satisfies PriceBreakdown,
} as const;

const SORT_COORDS = {
    row1Y: 100,
    row1LeftJitterY: 101,
    row1MidJitterY: 99.5,
    row2Y: 200,
    row1LeftX: 100,
    row1MidX: 150,
    row1RightX: 250,
    row2LeftX: 120,
    row2RightX: 300,
    tieX: 150,
    tieY: 150,
} as const;

const GRID_COORDS = {
    col1X: 100,
    col2X: 150,
    col2ShiftedX: 155,
    col3X: 200,
    col3ShiftedX: 210,
    row1Y: 100,
    row2Y: 140,
    row3Y: 180,
} as const;

const IMPOSSIBLE_FILTER_VALUES = {
    minDealScore: 9.9,
    maxAllInDollars: 1,
} as const;

const ANGLED_ROW_COORDS = {
    leftX: 100,
    centerX: 150,
    rightX: 200,
    flatY: 100,
    driftedY: 130,
    relaxedSameRowMaxDeltaY: 35,
} as const;

const VERTICAL_CHOICE_COORDS = {
    originX: 150,
    originY: 100,
    offsetX: 180,
    closerY: 140,
    fartherY: 150,
} as const;

const BUDGET_MAX_ALL_IN_DOLLARS = 120;

const RECOVERY_COORDS = {
    cheapLeftX: 60,
    filteredCenterX: 100,
    cheapRightX: 180,
    rowY: 100,
} as const;

const SNAP_FALLBACK_COORDS = {
    filteredX: 100,
    filteredY: 100,
    closerX: 130,
    closerY: 160,
    farX: 220,
    farY: 260,
} as const;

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
        sectionId: rest.sectionId ?? 'SEC-TEST',
        sectionName: rest.sectionName ?? 'Test Section',
        row: rest.row ?? 'A',
        seatNumber: rest.seatNumber ?? DEFAULT_SEAT_FIXTURE.seatNumber,
        isAvailable: rest.isAvailable ?? true,
        isAccessible: rest.isAccessible ?? false,
        isAisle: rest.isAisle ?? false,
        sightlineFactor: rest.sightlineFactor ?? DEFAULT_SEAT_FIXTURE.sightlineFactor,
        pricing: rest.pricing ?? DEFAULT_SEAT_FIXTURE.pricing,
        coordinates: { x, y },
        dealScore: rest.dealScore ?? DEFAULT_SEAT_FIXTURE.dealScore,
        dealTier: rest.dealTier ?? 'good',
        dealSummary: rest.dealSummary ?? 'Deal Score 7.5/10',
        relativePriceRatio:
            rest.relativePriceRatio ?? DEFAULT_SEAT_FIXTURE.relativePriceRatio,
    };
}

describe('isSeatNavigationKey', () => {
    it('accepts all six supported roving keys', () => {
        for (const key of [
            'ArrowLeft',
            'ArrowRight',
            'ArrowUp',
            'ArrowDown',
            'Home',
            'End',
        ] as const) {
            expect(isSeatNavigationKey(key)).toBe(true);
        }
    });

    it('rejects non-navigation keys, whitespace, and casing mismatches', () => {
        for (const invalidKey of [
            'Enter',
            ' ',
            'Escape',
            'Tab',
            'PageUp',
            'PageDown',
            'arrowleft',
            'HOME',
            '',
        ]) {
            expect(isSeatNavigationKey(invalidKey)).toBe(false);
        }
    });
});

describe('sortSeatsInReadingOrder', () => {
    it('sorts top-to-bottom by y, then left-to-right by x, ignoring sub-2px jitter', () => {
        const seats = [
            makeSeat({
                id: 'row2-right',
                x: SORT_COORDS.row2RightX,
                y: SORT_COORDS.row2Y,
            }),
            makeSeat({
                id: 'row1-right',
                x: SORT_COORDS.row1RightX,
                y: SORT_COORDS.row1Y,
            }),
            makeSeat({
                id: 'row1-left-jitter',
                x: SORT_COORDS.row1LeftX,
                y: SORT_COORDS.row1LeftJitterY,
            }),
            makeSeat({
                id: 'row1-mid-jitter',
                x: SORT_COORDS.row1MidX,
                y: SORT_COORDS.row1MidJitterY,
            }),
            makeSeat({
                id: 'row2-left',
                x: SORT_COORDS.row2LeftX,
                y: SORT_COORDS.row2Y,
            }),
        ];

        const sorted = sortSeatsInReadingOrder(seats);
        expect(sorted.map((s) => s.id)).toEqual([
            'row1-left-jitter',
            'row1-mid-jitter',
            'row1-right',
            'row2-left',
            'row2-right',
        ]);
    });

    it('breaks exact coordinate ties deterministically by seat ID and does not mutate input', () => {
        const a = makeSeat({ id: 'seat-b', x: SORT_COORDS.tieX, y: SORT_COORDS.tieY });
        const b = makeSeat({ id: 'seat-a', x: SORT_COORDS.tieX, y: SORT_COORDS.tieY });
        const original = [a, b];

        const sorted = sortSeatsInReadingOrder(original);
        expect(sorted.map((s) => s.id)).toEqual(['seat-a', 'seat-b']);
        expect(original.map((s) => s.id)).toEqual(['seat-b', 'seat-a']);
    });
});

describe('getNextFocusedSeatId', () => {
    const gridSeats: EnrichedSeatListing[] = [
        makeSeat({ id: 'r1-c1', x: GRID_COORDS.col1X, y: GRID_COORDS.row1Y }),
        makeSeat({ id: 'r1-c2', x: GRID_COORDS.col2X, y: GRID_COORDS.row1Y }),
        makeSeat({ id: 'r1-c3', x: GRID_COORDS.col3X, y: GRID_COORDS.row1Y }),
        makeSeat({ id: 'r2-c1', x: GRID_COORDS.col1X, y: GRID_COORDS.row2Y }),
        makeSeat({ id: 'r2-c2', x: GRID_COORDS.col2ShiftedX, y: GRID_COORDS.row2Y }),
        makeSeat({ id: 'r2-c3', x: GRID_COORDS.col3ShiftedX, y: GRID_COORDS.row2Y }),
        makeSeat({ id: 'r3-c1', x: GRID_COORDS.col1X, y: GRID_COORDS.row3Y }),
        makeSeat({ id: 'r3-c2', x: GRID_COORDS.col2X, y: GRID_COORDS.row3Y }),
        makeSeat({ id: 'r3-c3', x: GRID_COORDS.col3X, y: GRID_COORDS.row3Y }),
    ];

    it('returns null when seat list is empty or no seats match selectableOnly filters', () => {
        expect(
            getNextFocusedSeatId({
                seats: [],
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: null,
                key: 'Home',
            })
        ).toBeNull();

        const impossibleFilters: FilterState = {
            ...DEFAULT_FILTER_STATE,
            minDealScore: IMPOSSIBLE_FILTER_VALUES.minDealScore,
            maxAllInDollars: IMPOSSIBLE_FILTER_VALUES.maxAllInDollars,
        };

        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: impossibleFilters,
                currentSeatId: 'r1-c1',
                key: 'ArrowRight',
                selectableOnly: true,
            })
        ).toBeNull();
    });

    it('handles Home and End across reachable seats', () => {
        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r2-c2',
                key: 'Home',
            })
        ).toBe('r1-c1');

        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r1-c1',
                key: 'End',
            })
        ).toBe('r3-c3');
    });

    it('moves left, right, up, and down along the 2D grid', () => {
        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r2-c2',
                key: 'ArrowLeft',
            })
        ).toBe('r2-c1');

        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r2-c2',
                key: 'ArrowRight',
            })
        ).toBe('r2-c3');

        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r2-c2',
                key: 'ArrowUp',
            })
        ).toBe('r1-c2');

        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r2-c2',
                key: 'ArrowDown',
            })
        ).toBe('r3-c2');
    });

    it('stays on current seat at vertical boundaries and wraps horizontally across rows and ends', () => {
        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r1-c1',
                key: 'ArrowUp',
            })
        ).toBe('r1-c1');

        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r3-c3',
                key: 'ArrowDown',
            })
        ).toBe('r3-c3');

        // Row-to-row wrapping
        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r1-c3',
                key: 'ArrowRight',
            })
        ).toBe('r2-c1');

        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r2-c1',
                key: 'ArrowLeft',
            })
        ).toBe('r1-c3');

        // Loop from last seat back to first, and first seat back to last
        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r3-c3',
                key: 'ArrowRight',
            })
        ).toBe('r1-c1');

        expect(
            getNextFocusedSeatId({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'r1-c1',
                key: 'ArrowLeft',
            })
        ).toBe('r3-c3');
    });

    it('respects sameRowMaxDeltaY before wrapping to the next row on horizontal movement', () => {
        const angledSeats = [
            makeSeat({
                id: 'left-flat',
                x: ANGLED_ROW_COORDS.leftX,
                y: ANGLED_ROW_COORDS.flatY,
            }),
            makeSeat({
                id: 'center',
                x: ANGLED_ROW_COORDS.centerX,
                y: ANGLED_ROW_COORDS.flatY,
            }),
            makeSeat({
                id: 'next-row-left',
                x: ANGLED_ROW_COORDS.leftX,
                y: ANGLED_ROW_COORDS.driftedY,
            }),
            makeSeat({
                id: 'right-drifted',
                x: ANGLED_ROW_COORDS.rightX,
                y: ANGLED_ROW_COORDS.driftedY,
            }),
        ];

        // With default sameRowMaxDeltaY, right-drifted is too far vertically so ArrowRight wraps to next-row-left
        expect(
            getNextFocusedSeatId({
                seats: angledSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'center',
                key: 'ArrowRight',
            })
        ).toBe('next-row-left');

        // With relaxed sameRowMaxDeltaY, right-drifted is matched on the same row
        expect(
            getNextFocusedSeatId({
                seats: angledSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'center',
                key: 'ArrowRight',
                sameRowMaxDeltaY: ANGLED_ROW_COORDS.relaxedSameRowMaxDeltaY,
            })
        ).toBe('right-drifted');
    });

    it('weights cross-axis drift when choosing vertical candidates', () => {
        const verticalChoiceSeats = [
            makeSeat({
                id: 'origin',
                x: VERTICAL_CHOICE_COORDS.originX,
                y: VERTICAL_CHOICE_COORDS.originY,
            }),
            makeSeat({
                id: 'offset-closer',
                x: VERTICAL_CHOICE_COORDS.offsetX,
                y: VERTICAL_CHOICE_COORDS.closerY,
            }),
            makeSeat({
                id: 'aligned-farther',
                x: VERTICAL_CHOICE_COORDS.originX,
                y: VERTICAL_CHOICE_COORDS.fartherY,
            }),
        ];

        expect(
            getNextFocusedSeatId({
                seats: verticalChoiceSeats,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 'origin',
                key: 'ArrowDown',
            })
        ).toBe('aligned-farther');
    });

    it('skips sold or filtered-out seats when selectableOnly is true, but reaches them when false', () => {
        const seatsWithSoldMiddle = [
            makeSeat({
                id: 's1',
                x: GRID_COORDS.col1X,
                y: GRID_COORDS.row1Y,
                isAvailable: true,
            }),
            makeSeat({
                id: 's2-sold',
                x: GRID_COORDS.col2X,
                y: GRID_COORDS.row1Y,
                isAvailable: false,
                pricing: PRICING_FIXTURES.sold,
            }),
            makeSeat({
                id: 's3',
                x: GRID_COORDS.col3X,
                y: GRID_COORDS.row1Y,
                isAvailable: true,
            }),
        ];

        expect(
            getNextFocusedSeatId({
                seats: seatsWithSoldMiddle,
                filters: DEFAULT_FILTER_STATE,
                currentSeatId: 's1',
                key: 'ArrowRight',
                selectableOnly: true,
            })
        ).toBe('s3');

        expect(
            getNextFocusedSeatId({
                seats: seatsWithSoldMiddle,
                filters: { ...DEFAULT_FILTER_STATE, availableOnly: false },
                currentSeatId: 's1',
                key: 'ArrowRight',
                selectableOnly: false,
            })
        ).toBe('s2-sold');
    });

    it('recovers cleanly if currentSeatId is null or no longer in reachable seats', () => {
        const seats = [
            makeSeat({
                id: 'cheap-a',
                x: RECOVERY_COORDS.cheapLeftX,
                y: RECOVERY_COORDS.rowY,
                pricing: PRICING_FIXTURES.cheap,
            }),
            makeSeat({
                id: 'filtered-away',
                x: RECOVERY_COORDS.filteredCenterX,
                y: RECOVERY_COORDS.rowY,
                pricing: PRICING_FIXTURES.expensive,
            }),
            makeSeat({
                id: 'cheap-b',
                x: RECOVERY_COORDS.cheapRightX,
                y: RECOVERY_COORDS.rowY,
                pricing: PRICING_FIXTURES.cheap,
            }),
        ];

        const budgetFilters: FilterState = {
            ...DEFAULT_FILTER_STATE,
            maxAllInDollars: BUDGET_MAX_ALL_IN_DOLLARS,
        };

        expect(
            getNextFocusedSeatId({
                seats,
                filters: budgetFilters,
                currentSeatId: null,
                key: 'ArrowRight',
            })
        ).toBe('cheap-a');

        expect(
            getNextFocusedSeatId({
                seats,
                filters: budgetFilters,
                currentSeatId: 'filtered-away',
                key: 'ArrowRight',
            })
        ).toBe('cheap-b');
    });

    it('never returns a filtered-out seat ID when no directional neighbor exists', () => {
        const seats = [
            makeSeat({
                id: 'filtered-top-left',
                x: SNAP_FALLBACK_COORDS.filteredX,
                y: SNAP_FALLBACK_COORDS.filteredY,
                pricing: PRICING_FIXTURES.expensive,
            }),
            makeSeat({
                id: 'cheap-far-below',
                x: SNAP_FALLBACK_COORDS.farX,
                y: SNAP_FALLBACK_COORDS.farY,
                pricing: PRICING_FIXTURES.cheap,
            }),
            makeSeat({
                id: 'cheap-closer-below',
                x: SNAP_FALLBACK_COORDS.closerX,
                y: SNAP_FALLBACK_COORDS.closerY,
                pricing: PRICING_FIXTURES.cheap,
            }),
        ];

        const budgetFilters: FilterState = {
            ...DEFAULT_FILTER_STATE,
            maxAllInDollars: BUDGET_MAX_ALL_IN_DOLLARS,
        };

        expect(
            getNextFocusedSeatId({
                seats,
                filters: budgetFilters,
                currentSeatId: 'filtered-top-left',
                key: 'ArrowUp',
            })
        ).toBe('cheap-closer-below');

        expect(
            getNextFocusedSeatId({
                seats,
                filters: budgetFilters,
                currentSeatId: 'filtered-top-left',
                key: 'ArrowLeft',
            })
        ).toBe('cheap-closer-below');
    });

    it('works end-to-end against enriched MOCK_ARENA_EVENT listings', () => {
        const enriched = enrichListingsWithDealScores(MOCK_ARENA_EVENT.listings);
        const firstAvailable = sortSeatsInReadingOrder(
            enriched.filter((s) => s.isAvailable)
        )[0];

        const movedRight = getNextFocusedSeatId({
            seats: enriched,
            filters: DEFAULT_FILTER_STATE,
            currentSeatId: firstAvailable.id,
            key: 'ArrowRight',
        });

        expect(movedRight).toBeTruthy();
        expect(movedRight).not.toBe(firstAvailable.id);
    });
});
