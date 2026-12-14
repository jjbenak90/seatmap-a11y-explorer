import { describe, expect, it } from 'vitest';
import { MOCK_ARENA_EVENT } from '../data/mockVenueEvents';
import {
    classifyDealTier,
    computeMedian,
    createPriceBreakdown,
    enrichListingsWithDealScores,
    formatCentsToDollars,
} from '../lib/dealScore';
import {
    filterListings,
    getSeatStatus,
    matchesFilters,
    parseFiltersFromSearchParams,
    serializeFiltersToSearchParams,
} from '../lib/filters';
import { DEFAULT_FILTER_STATE, type SeatListing } from '../types/venue';

const CENTS_PER_DOLLAR = 100;
const SINGLE_CENT = 1;
const ZERO_CENTS = 0;

const SAMPLE_PRICING = {
    basePriceDollars: 199.99,
    feeRate: 0.18,
    facilityFeeDollars: 5,
    expectedBasePriceCents: 19999,
    expectedFeesCents: 4100,
    expectedAllInPriceCents: 24099,
    expectedFormattedAllIn: '$240.99',
} as const;

const DEFAULT_FEE_SAMPLE = {
    basePriceDollars: 100,
    expectedBasePriceCents: 10000,
    expectedFeesCents: 2300,
    expectedAllInPriceCents: 12300,
} as const;

const ZERO_FEE_RATE = 0;
const ZERO_FACILITY_FEE_DOLLARS = 0;

const FORMAT_CENTS_CASES = {
    zeroCents: 0,
    trailingZeroCents: 1050,
    wholeDollarsCents: 12000,
    thousandsWholeCents: 125000,
    thousandsFractionalCents: 125050,
} as const;

const MEDIAN_SAMPLES = {
    singleValue: 42,
    oddUnsorted: [300, 100, 200] as const,
    expectedOddMedian: 200,
    evenUnsorted: [400, 100, 300, 200] as const,
    expectedEvenMedian: 250,
} as const;

const TIER_BOUNDARY_SCORES = {
    maxGreat: 10.0,
    sampleGreat: 8.7,
    minGreat: 8.5,
    maxGood: 8.4,
    minGood: 7.0,
    maxFair: 6.9,
    minFair: 5.0,
    maxAboveMarket: 4.9,
    minAboveMarket: 1.0,
} as const;

const SYNTHETIC_SEAT_DEFAULTS = {
    seatNumber: 2,
    basePriceDollars: 100,
    neutralSightline: 0.5,
    primeSightline: 0.95,
    lowSightline: 0.2,
    coordX: 100,
    coordY: 100,
} as const;

const CLAMP_TEST_PRICES_DOLLARS = {
    bargain: 10,
    median: 100,
    overpriced: 300,
} as const;

const EXPECTED_SCORES = {
    clampedMax: 10.0,
    clampedMin: 1.0,
    neutralMedian: 6.5,
    neutralMedianAisle: 6.8,
    medianPriceRatio: 1,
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

describe('dealScore & integer-cent pricing', () => {
    it('computes base, fees, and all-in cents without floating-point drift', () => {
        const breakdown = createPriceBreakdown(
            SAMPLE_PRICING.basePriceDollars,
            SAMPLE_PRICING.feeRate,
            SAMPLE_PRICING.facilityFeeDollars
        );
        expect(breakdown.basePriceCents).toBe(SAMPLE_PRICING.expectedBasePriceCents);
        expect(breakdown.feesCents).toBe(SAMPLE_PRICING.expectedFeesCents);
        expect(breakdown.allInPriceCents).toBe(SAMPLE_PRICING.expectedAllInPriceCents);
        expect(formatCentsToDollars(breakdown.allInPriceCents)).toBe(
            SAMPLE_PRICING.expectedFormattedAllIn
        );
    });

    it('applies default fees when omitted and supports zero-fee breakdowns', () => {
        const defaultBreakdown = createPriceBreakdown(
            DEFAULT_FEE_SAMPLE.basePriceDollars
        );
        expect(defaultBreakdown.basePriceCents).toBe(
            DEFAULT_FEE_SAMPLE.expectedBasePriceCents
        );
        expect(defaultBreakdown.feesCents).toBe(DEFAULT_FEE_SAMPLE.expectedFeesCents);
        expect(defaultBreakdown.allInPriceCents).toBe(
            DEFAULT_FEE_SAMPLE.expectedAllInPriceCents
        );

        const zeroFeeBreakdown = createPriceBreakdown(
            DEFAULT_FEE_SAMPLE.basePriceDollars,
            ZERO_FEE_RATE,
            ZERO_FACILITY_FEE_DOLLARS
        );
        expect(zeroFeeBreakdown.feesCents).toBe(ZERO_CENTS);
        expect(zeroFeeBreakdown.allInPriceCents).toBe(
            DEFAULT_FEE_SAMPLE.expectedBasePriceCents
        );
    });

    it('formats whole, fractional, zero, and thousands-separated cent values', () => {
        expect(formatCentsToDollars(FORMAT_CENTS_CASES.zeroCents)).toBe('$0');
        expect(formatCentsToDollars(FORMAT_CENTS_CASES.trailingZeroCents)).toBe(
            '$10.50'
        );
        expect(formatCentsToDollars(FORMAT_CENTS_CASES.wholeDollarsCents)).toBe('$120');
        expect(formatCentsToDollars(FORMAT_CENTS_CASES.thousandsWholeCents)).toBe(
            '$1,250'
        );
        expect(formatCentsToDollars(FORMAT_CENTS_CASES.thousandsFractionalCents)).toBe(
            '$1,250.50'
        );
    });
});

describe('computeMedian', () => {
    it('handles empty and single-element arrays', () => {
        expect(computeMedian([])).toBe(ZERO_CENTS);
        expect(computeMedian([MEDIAN_SAMPLES.singleValue])).toBe(
            MEDIAN_SAMPLES.singleValue
        );
    });

    it('computes odd and even medians without mutating the input array', () => {
        const oddInput = [...MEDIAN_SAMPLES.oddUnsorted];
        expect(computeMedian(oddInput)).toBe(MEDIAN_SAMPLES.expectedOddMedian);
        expect(oddInput).toEqual([...MEDIAN_SAMPLES.oddUnsorted]);

        const evenInput = [...MEDIAN_SAMPLES.evenUnsorted];
        expect(computeMedian(evenInput)).toBe(MEDIAN_SAMPLES.expectedEvenMedian);
        expect(evenInput).toEqual([...MEDIAN_SAMPLES.evenUnsorted]);
    });
});

describe('classifyDealTier', () => {
    it('classifies every deal tier accurately at threshold boundaries', () => {
        expect(classifyDealTier(TIER_BOUNDARY_SCORES.maxGreat)).toBe('great');
        expect(classifyDealTier(TIER_BOUNDARY_SCORES.sampleGreat)).toBe('great');
        expect(classifyDealTier(TIER_BOUNDARY_SCORES.minGreat)).toBe('great');

        expect(classifyDealTier(TIER_BOUNDARY_SCORES.maxGood)).toBe('good');
        expect(classifyDealTier(TIER_BOUNDARY_SCORES.minGood)).toBe('good');

        expect(classifyDealTier(TIER_BOUNDARY_SCORES.maxFair)).toBe('fair');
        expect(classifyDealTier(TIER_BOUNDARY_SCORES.minFair)).toBe('fair');

        expect(classifyDealTier(TIER_BOUNDARY_SCORES.maxAboveMarket)).toBe(
            'above-market'
        );
        expect(classifyDealTier(TIER_BOUNDARY_SCORES.minAboveMarket)).toBe(
            'above-market'
        );
    });
});

describe('enrichListingsWithDealScores', () => {
    it('returns an empty array when given no listings', () => {
        expect(enrichListingsWithDealScores([])).toEqual([]);
    });

    it('awards higher deal scores to below-median seats with strong sightlines', () => {
        const enriched = enrichListingsWithDealScores(MOCK_ARENA_EVENT.listings);
        const bargainFloor = enriched.find((s) => s.id === 'SEC-FLR-A-C-3');
        const expensiveFloor = enriched.find((s) => s.id === 'SEC-FLR-A-A-6');

        expect(bargainFloor).toBeDefined();
        expect(expensiveFloor).toBeDefined();
        expect(bargainFloor!.dealScore).toBeGreaterThan(expensiveFloor!.dealScore);
    });

    it('clamps extreme scores and formats below/at/above median summaries', () => {
        const [bargain, median, overpriced] = enrichListingsWithDealScores([
            makeSeatListing({
                id: 'BARGAIN',
                pricing: createPriceBreakdown(CLAMP_TEST_PRICES_DOLLARS.bargain),
            }),
            makeSeatListing({
                id: 'MEDIAN',
                pricing: createPriceBreakdown(CLAMP_TEST_PRICES_DOLLARS.median),
            }),
            makeSeatListing({
                id: 'OVERPRICED',
                pricing: createPriceBreakdown(CLAMP_TEST_PRICES_DOLLARS.overpriced),
            }),
        ]);

        expect(bargain.dealScore).toBe(EXPECTED_SCORES.clampedMax);
        expect(bargain.dealTier).toBe('great');
        expect(bargain.dealSummary).toContain('% below section median');

        expect(median.dealScore).toBe(EXPECTED_SCORES.neutralMedian);
        expect(median.dealTier).toBe('fair');
        expect(median.dealSummary).toContain('at section median price');
        expect(median.dealSummary).not.toContain('(');

        expect(overpriced.dealScore).toBe(EXPECTED_SCORES.clampedMin);
        expect(overpriced.dealTier).toBe('above-market');
        expect(overpriced.dealSummary).toContain('% above section median');
    });

    it('applies aisle bonus, sightline adjustment, and perk summary labels', () => {
        const [standardSeat, aisleSeat] = enrichListingsWithDealScores([
            makeSeatListing({ id: 'STD', isAisle: false }),
            makeSeatListing({ id: 'AISLE', isAisle: true }),
        ]);
        expect(standardSeat.dealScore).toBe(EXPECTED_SCORES.neutralMedian);
        expect(aisleSeat.dealScore).toBe(EXPECTED_SCORES.neutralMedianAisle);

        const [lowSightlineSeat, primePerkSeat] = enrichListingsWithDealScores([
            makeSeatListing({
                id: 'LOW-VIEW',
                sightlineFactor: SYNTHETIC_SEAT_DEFAULTS.lowSightline,
            }),
            makeSeatListing({
                id: 'PRIME-PERK',
                isAisle: true,
                isAccessible: true,
                sightlineFactor: SYNTHETIC_SEAT_DEFAULTS.primeSightline,
            }),
        ]);
        expect(primePerkSeat.dealScore).toBeGreaterThan(lowSightlineSeat.dealScore);
        expect(primePerkSeat.dealSummary).toContain(
            '(aisle seat, ADA accessible, prime sightline)'
        );
    });

    it('handles zero-priced listings without producing NaN or Infinity', () => {
        const [freeSeat] = enrichListingsWithDealScores([
            makeSeatListing({
                id: 'FREE-SEAT',
                pricing: {
                    basePriceCents: ZERO_CENTS,
                    feesCents: ZERO_CENTS,
                    allInPriceCents: ZERO_CENTS,
                },
            }),
        ]);

        expect(freeSeat.relativePriceRatio).toBe(EXPECTED_SCORES.medianPriceRatio);
        expect(Number.isFinite(freeSeat.dealScore)).toBe(true);
        expect(freeSeat.dealScore).toBe(EXPECTED_SCORES.neutralMedian);
    });
});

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
