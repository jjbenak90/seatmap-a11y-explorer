import type {
    DealTier,
    EnrichedSeatListing,
    PriceBreakdown,
    SeatListing,
} from '../types/venue';

const CENTS_PER_DOLLAR = 100;
const CURRENCY_FRACTION_DIGITS = 2;
const DEFAULT_FEE_RATE = 0.18;
const DEFAULT_FACILITY_FEE_DOLLARS = 5;

const MIN_DEAL_SCORE = 1.0;
const MAX_DEAL_SCORE = 10.0;
const DEAL_SCORE_DECIMAL_PLACES = 1;
const DEAL_SCORE_ROUNDING_FACTOR = 10 ** DEAL_SCORE_DECIMAL_PLACES;

const DEAL_TIER_THRESHOLDS = {
    great: 8.5,
    good: 7.0,
    fair: 5.0,
} as const;

const MEDIAN_PRICE_RATIO = 1;
const BELOW_MEDIAN_RATIO_THRESHOLD = 0.97;
const ABOVE_MEDIAN_RATIO_THRESHOLD = 1.03;
const PERCENT_SCALE = 100;
const PRIME_SIGHTLINE_THRESHOLD = 0.9;

const SCORING_WEIGHTS = {
    basePriceScore: 6.5,
    priceRatioMultiplier: 10,
    neutralSightlineFactor: 0.5,
    sightlineMultiplier: 1.5,
    aisleBonus: 0.3,
} as const;

/**
 * Builds integer-cent pricing from whole/fractional dollars to avoid
 * floating-point rounding drift in totals and filter comparisons.
 */
export function createPriceBreakdown(
    basePriceDollars: number,
    feeRate = DEFAULT_FEE_RATE,
    facilityFeeDollars = DEFAULT_FACILITY_FEE_DOLLARS
): PriceBreakdown {
    const basePriceCents = Math.round(basePriceDollars * CENTS_PER_DOLLAR);
    const feesCents =
        Math.round(basePriceCents * feeRate) +
        Math.round(facilityFeeDollars * CENTS_PER_DOLLAR);

    return {
        basePriceCents,
        feesCents,
        allInPriceCents: basePriceCents + feesCents,
    };
}

export function formatCentsToDollars(cents: number): string {
    const dollars = cents / CENTS_PER_DOLLAR;
    return Number.isInteger(dollars)
        ? `$${dollars.toLocaleString('en-US')}`
        : `$${dollars.toLocaleString('en-US', {
            minimumFractionDigits: CURRENCY_FRACTION_DIGITS,
            maximumFractionDigits: CURRENCY_FRACTION_DIGITS,
        })}`;
}

export function computeMedian(values: number[]): number {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0
        ? (sorted[mid - 1] + sorted[mid]) / 2
        : sorted[mid];
}

export function classifyDealTier(dealScore: number): DealTier {
    if (dealScore >= DEAL_TIER_THRESHOLDS.great) return 'great';
    if (dealScore >= DEAL_TIER_THRESHOLDS.good) return 'good';
    if (dealScore >= DEAL_TIER_THRESHOLDS.fair) return 'fair';
    return 'above-market';
}

function describePriceComparison(relativePriceRatio: number): string {
    const pctDelta = Math.round(
        Math.abs(MEDIAN_PRICE_RATIO - relativePriceRatio) * PERCENT_SCALE
    );
    if (relativePriceRatio <= BELOW_MEDIAN_RATIO_THRESHOLD) {
        return `${pctDelta}% below section median`;
    }
    if (relativePriceRatio >= ABOVE_MEDIAN_RATIO_THRESHOLD) {
        return `${pctDelta}% above section median`;
    }
    return 'at section median price';
}

function buildDealSummary(
    dealScore: number,
    relativePriceRatio: number,
    listing: SeatListing
): string {
    const priceComparison = describePriceComparison(relativePriceRatio);

    const perks: string[] = [];
    if (listing.isAisle) perks.push('aisle seat');
    if (listing.isAccessible) perks.push('ADA accessible');
    if (listing.sightlineFactor >= PRIME_SIGHTLINE_THRESHOLD) {
        perks.push('prime sightline');
    }

    const perkSuffix = perks.length > 0 ? ` (${perks.join(', ')})` : '';
    return `Deal Score ${dealScore.toFixed(DEAL_SCORE_DECIMAL_PLACES)}/${MAX_DEAL_SCORE} — ${priceComparison}${perkSuffix}.`;
}

/**
 * Computes deterministic 1.0–10.0 Deal Scores across event listings by
 * comparing each seat's all-in price to its section median and weighting
 * sightline quality and seat perks.
 */
export function enrichListingsWithDealScores(
    listings: SeatListing[]
): EnrichedSeatListing[] {
    const pricesBySection = new Map<string, number[]>();

    for (const listing of listings) {
        const bucket = pricesBySection.get(listing.sectionId) ?? [];
        bucket.push(listing.pricing.allInPriceCents);
        pricesBySection.set(listing.sectionId, bucket);
    }

    const sectionMedians = new Map<string, number>();
    for (const [sectionId, prices] of pricesBySection.entries()) {
        sectionMedians.set(sectionId, computeMedian(prices));
    }

    return listings.map((listing) => {
        const medianCents =
            sectionMedians.get(listing.sectionId) || listing.pricing.allInPriceCents;
        const relativePriceRatio =
            medianCents > 0
                ? listing.pricing.allInPriceCents / medianCents
                : MEDIAN_PRICE_RATIO;

        const priceComponent =
            SCORING_WEIGHTS.basePriceScore +
            (MEDIAN_PRICE_RATIO - relativePriceRatio) *
                SCORING_WEIGHTS.priceRatioMultiplier;
        const sightlineAdjustment =
            (listing.sightlineFactor - SCORING_WEIGHTS.neutralSightlineFactor) *
            SCORING_WEIGHTS.sightlineMultiplier;
        const aisleBonus = listing.isAisle ? SCORING_WEIGHTS.aisleBonus : 0;

        const rawScore = priceComponent + sightlineAdjustment + aisleBonus;
        const roundedScore =
            Math.round(rawScore * DEAL_SCORE_ROUNDING_FACTOR) /
            DEAL_SCORE_ROUNDING_FACTOR;
        const clamped = Math.min(
            MAX_DEAL_SCORE,
            Math.max(MIN_DEAL_SCORE, roundedScore)
        );

        return {
            ...listing,
            dealScore: clamped,
            dealTier: classifyDealTier(clamped),
            relativePriceRatio,
            dealSummary: buildDealSummary(clamped, relativePriceRatio, listing),
        };
    });
}