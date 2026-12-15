import { describe, expect, it } from 'vitest';
import { MOCK_ARENA_EVENT } from '../data/mockVenueEvents';
import { DEFAULT_FILTER_STATE, type SeatListing } from '../types/venue';
import { createPriceBreakdown, enrichListingsWithDealScores } from './dealScore';
import {
    filterListings,
    getSeatStatus,
    hasActiveFilters,
    matchesFilters,
    parseFiltersFromSearchParams,
    serializeFiltersToSearchParams,
} from './filters';

const CENTS_PER_DOLLAR = 100;
const SINGLE_CENT = 1;
const ZERO_CENTS = 0;

const SYNTHETIC_SEAT_DEFAULTS = {
    seatNumber: 2,
    basePriceDollars: 100,
    neutralSightline: 0.5,
    coordX: 100,
    coordY: 100,
} as const;

const FILTER_MAX_ALL_IN_DOLLARS = 120;
const FILTER_MAX_ALL_IN_CENTS = FILTER_MAX_ALL_IN_DOLLARS * CENTS_PER_DOLLAR;
const FILTER_MIN_DEAL_SCORE = 7.5;

const BOUNDARY_MAX_DOLLARS = 100;
const BOUNDARY_EXACT_CENTS = BOUNDARY_MAX_DOLLARS * CENTS_PER_DOLLAR;
const BOUNDARY_OVER_BY_ONE_CENT = BOUNDARY_EXACT_CENTS + SINGLE_CENT;

const EXPENSIVE_SEAT_MIN_CENTS = 30000;
const STRICT_MAX_ALL_IN_DOLLARS = 150;

const ROUND_TRIP_MAX_ALL_IN_DOLLARS = 225;
const ROUND_TRIP_MIN_DEAL_SCORE = 7.5;
const EXPECTED_ROUNDED_MIN_DEAL_SCORE = 7.6;

function makeSeatListing(overrides: Partial<SeatListing> = {}): SeatListing {
    return {
        id: 'SEC-TEST-A-2',
        sectionId: 'SEC-TEST',
        sectionName: 'Test Section',
        row: 'A',
        seatNumber: SYNTHETIC_SEAT_DEFAULTS.seatNumber,
        isAvailable: true,
        isAccessible: false,
        isAisle: false,
        sightlineFactor: SYNTHETIC_SEAT_DEFAULTS.neutralSightline,
        pricing: createPriceBreakdown(SYNTHETIC_SEAT_DEFAULTS.basePriceDollars),
        coordinates: {
            x: SYNTHETIC_SEAT_DEFAULTS.coordX,
            y: SYNTHETIC_SEAT_DEFAULTS.coordY,
        },
        ...overrides,
    };
}

describe('filters & URL serialization', () => {
    const enriched = enrichListingsWithDealScores(MOCK_ARENA_EVENT.listings);

    it('filters by maxAllInDollars, minDealScore, and aisleOnly', () => {
        const results = filterListings(enriched, {
            ...DEFAULT_FILTER_STATE,
            maxAllInDollars: FILTER_MAX_ALL_IN_DOLLARS,
            minDealScore: FILTER_MIN_DEAL_SCORE,
            aisleOnly: true,
        });

        expect(results.length).toBeGreaterThan(0);
        for (const seat of results) {
            expect(seat.isAvailable).toBe(true);
            expect(seat.pricing.allInPriceCents).toBeLessThanOrEqual(
                FILTER_MAX_ALL_IN_CENTS
            );
            expect(seat.dealScore).toBeGreaterThanOrEqual(FILTER_MIN_DEAL_SCORE);
            expect(seat.isAisle).toBe(true);
        }
    });

    it('filters by accessibleOnly, sectionIds, rows, and availableOnly=false', () => {
        const accessibleResults = filterListings(enriched, {
            ...DEFAULT_FILTER_STATE,
            accessibleOnly: true,
        });
        expect(accessibleResults.length).toBeGreaterThan(0);
        for (const seat of accessibleResults) {
            expect(seat.isAccessible).toBe(true);
            expect(seat.isAvailable).toBe(true);
        }

        const scopedResults = filterListings(enriched, {
            ...DEFAULT_FILTER_STATE,
            sectionIds: ['SEC-104'],
            rows: ['2'],
        });
        expect(scopedResults.length).toBeGreaterThan(0);
        for (const seat of scopedResults) {
            expect(seat.sectionId).toBe('SEC-104');
            expect(seat.row).toBe('2');
        }

        const availableOnlyResults = filterListings(enriched, DEFAULT_FILTER_STATE);
        const allResults = filterListings(enriched, {
            ...DEFAULT_FILTER_STATE,
            availableOnly: false,
        });
        expect(allResults.length).toBe(enriched.length);
        expect(allResults.length).toBeGreaterThan(availableOnlyResults.length);
    });

    it('treats maxAllInDollars as an inclusive cent boundary', () => {
        const [exactSeat, overByOneCentSeat] = enrichListingsWithDealScores([
            makeSeatListing({
                id: 'EXACT-LIMIT',
                pricing: {
                    basePriceCents: BOUNDARY_EXACT_CENTS,
                    feesCents: ZERO_CENTS,
                    allInPriceCents: BOUNDARY_EXACT_CENTS,
                },
            }),
            makeSeatListing({
                id: 'OVER-LIMIT',
                pricing: {
                    basePriceCents: BOUNDARY_OVER_BY_ONE_CENT,
                    feesCents: ZERO_CENTS,
                    allInPriceCents: BOUNDARY_OVER_BY_ONE_CENT,
                },
            }),
        ]);

        const priceFilter = {
            ...DEFAULT_FILTER_STATE,
            maxAllInDollars: BOUNDARY_MAX_DOLLARS,
        };
        expect(matchesFilters(exactSeat, priceFilter)).toBe(true);
        expect(matchesFilters(overByOneCentSeat, priceFilter)).toBe(false);
    });

    it('distinguishes available, sold, and filtered-out seat statuses for accessible rendering', () => {
        const soldSeat = enriched.find((s) => !s.isAvailable)!;
        const expensiveSeat = enriched.find(
            (s) => s.isAvailable && s.pricing.allInPriceCents > EXPENSIVE_SEAT_MIN_CENTS
        )!;
        const affordableSeat = enriched.find(
            (s) =>
                s.isAvailable &&
                s.pricing.allInPriceCents <= STRICT_MAX_ALL_IN_DOLLARS * CENTS_PER_DOLLAR
        )!;

        const strictFilters = {
            ...DEFAULT_FILTER_STATE,
            maxAllInDollars: STRICT_MAX_ALL_IN_DOLLARS,
        };
        expect(getSeatStatus(affordableSeat, strictFilters)).toBe('available');
        expect(getSeatStatus(soldSeat, strictFilters)).toBe('sold');
        expect(getSeatStatus(expensiveSeat, strictFilters)).toBe('filtered-out');
    });

    it('detects whether any non-default filter criteria are active', () => {
        expect(hasActiveFilters(DEFAULT_FILTER_STATE)).toBe(false);
        expect(
            hasActiveFilters({
                ...DEFAULT_FILTER_STATE,
                maxAllInDollars: FILTER_MAX_ALL_IN_DOLLARS,
            })
        ).toBe(true);
        expect(
            hasActiveFilters({
                ...DEFAULT_FILTER_STATE,
                minDealScore: FILTER_MIN_DEAL_SCORE,
            })
        ).toBe(true);
        expect(
            hasActiveFilters({ ...DEFAULT_FILTER_STATE, sectionIds: ['SEC-104'] })
        ).toBe(true);
        expect(
            hasActiveFilters({ ...DEFAULT_FILTER_STATE, rows: ['A'] })
        ).toBe(true);
        expect(
            hasActiveFilters({ ...DEFAULT_FILTER_STATE, accessibleOnly: true })
        ).toBe(true);
        expect(
            hasActiveFilters({ ...DEFAULT_FILTER_STATE, aisleOnly: true })
        ).toBe(true);
        expect(
            hasActiveFilters({ ...DEFAULT_FILTER_STATE, availableOnly: false })
        ).toBe(true);
    });

    it('omits default values on serialization and restores defaults from empty params', () => {
        const params = serializeFiltersToSearchParams(DEFAULT_FILTER_STATE);
        expect(params.toString()).toBe('');
        expect(parseFiltersFromSearchParams(new URLSearchParams())).toEqual(
            DEFAULT_FILTER_STATE
        );
    });

    it('round-trips non-default filter state cleanly through URLSearchParams', () => {
        const state = {
            maxAllInDollars: ROUND_TRIP_MAX_ALL_IN_DOLLARS,
            minDealScore: ROUND_TRIP_MIN_DEAL_SCORE,
            sectionIds: ['SEC-104', 'SEC-208'],
            rows: ['A', '1'],
            accessibleOnly: true,
            aisleOnly: false,
            availableOnly: false,
        };

        const params = serializeFiltersToSearchParams(state);
        const parsed = parseFiltersFromSearchParams(params);
        expect(parsed).toEqual(state);
    });

    it('sanitizes invalid, out-of-range, and messy whitespace/casing query params', () => {
        const messyParams = new URLSearchParams(
            'maxPrice=-50&minDeal=99&sections=%20SEC-104%20,,SEC-208,&rows=%20a,%20,b%20&ada=true&aisle=0&showSold=no'
        );
        expect(parseFiltersFromSearchParams(messyParams)).toEqual({
            maxAllInDollars: null,
            minDealScore: DEFAULT_FILTER_STATE.minDealScore,
            sectionIds: ['SEC-104', 'SEC-208'],
            rows: ['A', 'B'],
            accessibleOnly: false,
            aisleOnly: false,
            availableOnly: true,
        });

        const roundingParams = new URLSearchParams('maxPrice=abc&minDeal=7.56');
        const parsed = parseFiltersFromSearchParams(roundingParams);
        expect(parsed.maxAllInDollars).toBeNull();
        expect(parsed.minDealScore).toBe(EXPECTED_ROUNDED_MIN_DEAL_SCORE);
    });
});
