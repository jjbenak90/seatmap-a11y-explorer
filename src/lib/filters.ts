import {
    DEFAULT_FILTER_STATE,
    type EnrichedSeatListing,
    type FilterState,
    type SeatStatus,
} from '../types/venue';

export function matchesFilters(
    listing: EnrichedSeatListing,
    filters: FilterState
): boolean {
    if (filters.availableOnly && !listing.isAvailable) {
        return false;
    }

    if (
        filters.maxAllInDollars !== null &&
        listing.pricing.allInPriceCents > Math.round(filters.maxAllInDollars * 100)
    ) {
        return false;
    }

    if (listing.dealScore < filters.minDealScore) {
        return false;
    }

    if (
        filters.sectionIds.length > 0 &&
        !filters.sectionIds.includes(listing.sectionId)
    ) {
        return false;
    }

    if (filters.rows.length > 0 && !filters.rows.includes(listing.row)) {
        return false;
    }

    if (filters.accessibleOnly && !listing.isAccessible) {
        return false;
    }

    if (filters.aisleOnly && !listing.isAisle) {
        return false;
    }

    return true;
}

export function getSeatStatus(
    listing: EnrichedSeatListing,
    filters: FilterState
): SeatStatus {
    if (!listing.isAvailable) {
        return 'sold';
    }
    return matchesFilters(listing, filters) ? 'available' : 'filtered-out';
}

export function filterListings(
    listings: EnrichedSeatListing[],
    filters: FilterState
): EnrichedSeatListing[] {
    return listings.filter((listing) => matchesFilters(listing, filters));
}

export function hasActiveFilters(filters: FilterState): boolean {
    return (
        filters.maxAllInDollars !== DEFAULT_FILTER_STATE.maxAllInDollars ||
        filters.minDealScore > DEFAULT_FILTER_STATE.minDealScore ||
        filters.sectionIds.length > 0 ||
        filters.rows.length > 0 ||
        filters.accessibleOnly !== DEFAULT_FILTER_STATE.accessibleOnly ||
        filters.aisleOnly !== DEFAULT_FILTER_STATE.aisleOnly ||
        filters.availableOnly !== DEFAULT_FILTER_STATE.availableOnly
    );
}

/**
 * Serializes non-default filter values into URLSearchParams for shareable links.
 */
export function serializeFiltersToSearchParams(
    filters: FilterState
): URLSearchParams {
    const params = new URLSearchParams();

    if (filters.maxAllInDollars !== null && filters.maxAllInDollars > 0) {
        params.set('maxPrice', String(Math.round(filters.maxAllInDollars)));
    }

    if (filters.minDealScore > DEFAULT_FILTER_STATE.minDealScore) {
        params.set('minDeal', String(filters.minDealScore));
    }

    if (filters.sectionIds.length > 0) {
        params.set('sections', filters.sectionIds.join(','));
    }

    if (filters.rows.length > 0) {
        params.set('rows', filters.rows.join(','));
    }

    if (filters.accessibleOnly) {
        params.set('ada', '1');
    }

    if (filters.aisleOnly) {
        params.set('aisle', '1');
    }

    if (!filters.availableOnly) {
        params.set('showSold', '1');
    }

    return params;
}

/**
 * Parses URLSearchParams into a validated FilterState with safe fallbacks.
 */
export function parseFiltersFromSearchParams(
    params: URLSearchParams
): FilterState {
    const rawMaxPrice = params.get('maxPrice');
    const parsedMaxPrice = rawMaxPrice !== null ? Number(rawMaxPrice) : NaN;
    const maxAllInDollars =
        Number.isFinite(parsedMaxPrice) && parsedMaxPrice > 0
            ? Math.round(parsedMaxPrice)
            : null;

    const rawMinDeal = params.get('minDeal');
    const parsedMinDeal = rawMinDeal !== null ? Number(rawMinDeal) : NaN;
    const minDealScore =
        Number.isFinite(parsedMinDeal) && parsedMinDeal >= 1 && parsedMinDeal <= 10
            ? Math.round(parsedMinDeal * 10) / 10
            : DEFAULT_FILTER_STATE.minDealScore;

    const sectionIds =
        params
            .get('sections')
            ?.split(',')
            .map((s) => s.trim())
            .filter(Boolean) ?? [];

    const rows =
        params
            .get('rows')
            ?.split(',')
            .map((r) => r.trim().toUpperCase())
            .filter(Boolean) ?? [];

    return {
        maxAllInDollars,
        minDealScore,
        sectionIds,
        rows,
        accessibleOnly: params.get('ada') === '1',
        aisleOnly: params.get('aisle') === '1',
        availableOnly: params.get('showSold') !== '1',
    };
}