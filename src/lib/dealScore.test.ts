import { describe, expect, it } from 'vitest';
import { MOCK_ARENA_EVENT } from '../data/mockVenueEvents';
import type { SeatListing } from '../types/venue';
import {
    classifyDealTier,
    computeMedian,
    createPriceBreakdown,
    enrichListingsWithDealScores,
    formatCentsToDollars,
} from './dealScore';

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
