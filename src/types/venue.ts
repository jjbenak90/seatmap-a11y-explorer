export type SeatStatus = 'available' | 'sold' | 'filtered-out';
export type DealTier = 'great' | 'good' | 'fair' | 'above-market';
export type SectionTier = 'floor' | 'lower-bowl' | 'club' | 'upper-bowl';

export interface PriceBreakdown {
    basePriceCents: number;
    feesCents: number;
    allInPriceCents: number;
}

export interface SeatListing {
    id: string;
    sectionId: string;
    sectionName: string;
    row: string;
    seatNumber: number;
    isAvailable: boolean;
    isAccessible: boolean;
    isAisle: boolean;
    sightlineFactor: number; // 0.0 to 1.0
    pricing: PriceBreakdown;
    coordinates: { x: number; y: number };
}

export interface EnrichedSeatListing extends SeatListing {
    dealScore: number; // 1.0 to 10.0
    dealTier: DealTier;
    dealSummary: string;
    relativePriceRatio: number;
}

export interface VenueSection {
    id: string;
    name: string;
    tier: SectionTier;
    svgPolygon: string;
    labelPosition: { x: number; y: number };
    rows: string[];
}

export interface VenueEvent {
    id: string;
    title: string;
    venueName: string;
    city: string;
    eventDateIso: string;
    viewBox: { width: number; height: number };
    stagePolygon: string;
    sections: VenueSection[];
    listings: SeatListing[];
}

export interface FilterState {
    maxAllInDollars: number | null;
    minDealScore: number;
    sectionIds: string[];
    rows: string[];
    accessibleOnly: boolean;
    aisleOnly: boolean;
    availableOnly: boolean;
}

export const DEFAULT_FILTER_STATE: FilterState = {
    maxAllInDollars: null,
    minDealScore: 1,
    sectionIds: [],
    rows: [],
    accessibleOnly: false,
    aisleOnly: false,
    availableOnly: true,
};