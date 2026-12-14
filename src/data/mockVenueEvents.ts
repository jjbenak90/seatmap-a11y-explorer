import { createPriceBreakdown } from '../lib/dealScore';
import type { SeatListing, VenueEvent, VenueSection } from '../types/venue';

const ARENA_VIEWBOX = { width: 1000, height: 720 } as const;
const STAGE_BOUNDS = { left: 330, right: 670, top: 70, bottom: 185 } as const;
const DEFAULT_BASE_PRICE_DOLLARS = 120;

const SIGHTLINE_CONFIG = {
    baseScore: 1.0,
    rowDecayPerStep: 0.08,
    centerOffsetDecayPerSeat: 0.04,
    minFloor: 0.55,
} as const;

interface SectionBounds {
    topLeftX: number;
    topRightX: number;
    bottomRightX: number;
    bottomLeftX: number;
    topY: number;
    bottomY: number;
}

interface SectionGridConfig {
    originX: number;
    originY: number;
    colSpacing: number;
    rowSpacing: number;
    seatsPerRow: number;
}

interface RowPriceSpec {
    rowLabel: string;
    basePricesDollars: number[];
}

interface SectionSeedSpec {
    section: VenueSection;
    grid: SectionGridConfig;
    rowPrices: RowPriceSpec[];
    soldSeatIds: readonly string[];
    accessibleSeatIds: readonly string[];
}

function boundsToPolygonPoints(bounds: SectionBounds): string {
    return [
        `${bounds.topLeftX},${bounds.topY}`,
        `${bounds.topRightX},${bounds.topY}`,
        `${bounds.bottomRightX},${bounds.bottomY}`,
        `${bounds.bottomLeftX},${bounds.bottomY}`,
    ].join(' ');
}

function formatSeatId(
    sectionId: string,
    rowLabel: string,
    seatNumber: number
): string {
    return `${sectionId}-${rowLabel}-${seatNumber}`;
}

function computeSightlineFactor(
    rowIndex: number,
    seatIndex: number,
    seatsPerRow: number
): number {
    const rowMidpoint = (seatsPerRow - 1) / 2;
    const distanceFromCenter = Math.abs(seatIndex - rowMidpoint);
    const rawFactor =
        SIGHTLINE_CONFIG.baseScore -
        rowIndex * SIGHTLINE_CONFIG.rowDecayPerStep -
        distanceFromCenter * SIGHTLINE_CONFIG.centerOffsetDecayPerSeat;

    return Math.max(SIGHTLINE_CONFIG.minFloor, Math.round(rawFactor * 100) / 100);
}

function createSection(
    id: string,
    name: string,
    tier: VenueSection['tier'],
    rows: string[],
    bounds: SectionBounds,
    labelOffsetY = 22
): VenueSection {
    const centerX = Math.round((bounds.topLeftX + bounds.topRightX) / 2);
    return {
        id,
        name,
        tier,
        svgPolygon: boundsToPolygonPoints(bounds),
        labelPosition: { x: centerX, y: bounds.topY + labelOffsetY },
        rows,
    };
}

function buildSectionListings(spec: SectionSeedSpec): SeatListing[] {
    const { section, grid, rowPrices, soldSeatIds, accessibleSeatIds } = spec;
    const soldSet = new Set(soldSeatIds);
    const accessibleSet = new Set(accessibleSeatIds);
    const priceMap = new Map(
        rowPrices.map((entry) => [entry.rowLabel, entry.basePricesDollars])
    );

    const listings: SeatListing[] = [];

    section.rows.forEach((rowLabel, rowIndex) => {
        const rowDollars = priceMap.get(rowLabel) ?? [];

        for (let seatIdx = 0; seatIdx < grid.seatsPerRow; seatIdx++) {
            const seatNumber = seatIdx + 1;
            const seatId = formatSeatId(section.id, rowLabel, seatNumber);
            const baseDollars = rowDollars[seatIdx] ?? DEFAULT_BASE_PRICE_DOLLARS;
            const isAisle = seatNumber === 1 || seatNumber === grid.seatsPerRow;

            listings.push({
                id: seatId,
                sectionId: section.id,
                sectionName: section.name,
                row: rowLabel,
                seatNumber,
                isAvailable: !soldSet.has(seatId),
                isAccessible: accessibleSet.has(seatId),
                isAisle,
                sightlineFactor: computeSightlineFactor(rowIndex, seatIdx, grid.seatsPerRow),
                pricing: createPriceBreakdown(baseDollars),
                coordinates: {
                    x: grid.originX + seatIdx * grid.colSpacing,
                    y: grid.originY + rowIndex * grid.rowSpacing,
                },
            });
        }
    });

    return listings;
}

const FLOOR_A = createSection(
    'SEC-FLR-A',
    'Floor A (Center)',
    'floor',
    ['A', 'B', 'C'],
    { topLeftX: 360, topRightX: 640, bottomRightX: 660, bottomLeftX: 340, topY: 250, bottomY: 410 }
);

const LOWER_WEST_104 = createSection(
    'SEC-104',
    'Lower Bowl 104 (West)',
    'lower-bowl',
    ['1', '2', '3'],
    { topLeftX: 140, topRightX: 320, bottomRightX: 320, bottomLeftX: 120, topY: 240, bottomY: 460 },
    25
);

const LOWER_EAST_112 = createSection(
    'SEC-112',
    'Lower Bowl 112 (East)',
    'lower-bowl',
    ['1', '2', '3'],
    { topLeftX: 680, topRightX: 860, bottomRightX: 880, bottomLeftX: 680, topY: 250, bottomY: 460 },
    15
);

const UPPER_CENTER_208 = createSection(
    'SEC-208',
    'Upper Center 208',
    'upper-bowl',
    ['A', 'B', 'C'],
    { topLeftX: 310, topRightX: 690, bottomRightX: 730, bottomLeftX: 270, topY: 490, bottomY: 660 }
);

const SECTIONS: VenueSection[] = [
    FLOOR_A,
    LOWER_WEST_104,
    LOWER_EAST_112,
    UPPER_CENTER_208,
];

const SECTION_SEEDS: SectionSeedSpec[] = [
    {
        section: FLOOR_A,
        grid: { originX: 390, originY: 300, colSpacing: 44, rowSpacing: 38, seatsPerRow: 6 },
        rowPrices: [
            { rowLabel: 'A', basePricesDollars: [340, 325, 295, 330, 345, 360] },
            { rowLabel: 'B', basePricesDollars: [290, 275, 240, 280, 285, 300] },
            { rowLabel: 'C', basePricesDollars: [250, 245, 215, 240, 255, 260] },
        ],
        soldSeatIds: [
            formatSeatId(FLOOR_A.id, 'A', 2),
            formatSeatId(FLOOR_A.id, 'B', 5),
        ],
        accessibleSeatIds: [
            formatSeatId(FLOOR_A.id, 'C', 1),
            formatSeatId(FLOOR_A.id, 'C', 6),
        ],
    },
    {
        section: LOWER_WEST_104,
        grid: { originX: 155, originY: 300, colSpacing: 42, rowSpacing: 42, seatsPerRow: 4 },
        rowPrices: [
            { rowLabel: '1', basePricesDollars: [195, 185, 160, 190] },
            { rowLabel: '2', basePricesDollars: [175, 170, 165, 180] },
            { rowLabel: '3', basePricesDollars: [155, 150, 145, 130] },
        ],
        soldSeatIds: [
            formatSeatId(LOWER_WEST_104.id, '1', 1),
            formatSeatId(LOWER_WEST_104.id, '2', 3),
        ],
        accessibleSeatIds: [formatSeatId(LOWER_WEST_104.id, '3', 1)],
    },
    {
        section: LOWER_EAST_112,
        grid: { originX: 715, originY: 300, colSpacing: 42, rowSpacing: 42, seatsPerRow: 4 },
        rowPrices: [
            { rowLabel: '1', basePricesDollars: [190, 185, 195, 200] },
            { rowLabel: '2', basePricesDollars: [145, 175, 170, 180] },
            { rowLabel: '3', basePricesDollars: [150, 155, 148, 160] },
        ],
        soldSeatIds: [formatSeatId(LOWER_EAST_112.id, '1', 4)],
        accessibleSeatIds: [formatSeatId(LOWER_EAST_112.id, '3', 4)],
    },
    {
        section: UPPER_CENTER_208,
        grid: { originX: 350, originY: 545, colSpacing: 60, rowSpacing: 38, seatsPerRow: 6 },
        rowPrices: [
            { rowLabel: 'A', basePricesDollars: [95, 92, 74, 90, 94, 98] },
            { rowLabel: 'B', basePricesDollars: [82, 80, 78, 84, 79, 85] },
            { rowLabel: 'C', basePricesDollars: [70, 68, 65, 58, 72, 74] },
        ],
        soldSeatIds: [
            formatSeatId(UPPER_CENTER_208.id, 'A', 1),
            formatSeatId(UPPER_CENTER_208.id, 'B', 4),
            formatSeatId(UPPER_CENTER_208.id, 'C', 2),
        ],
        accessibleSeatIds: [
            formatSeatId(UPPER_CENTER_208.id, 'A', 1),
            formatSeatId(UPPER_CENTER_208.id, 'A', 6),
        ],
    },
];

const ALL_LISTINGS: SeatListing[] = SECTION_SEEDS.flatMap(buildSectionListings);

export const MOCK_ARENA_EVENT: VenueEvent = {
    id: 'evt-chi-health-2026',
    title: 'The Midnight Tour — Omaha Arena Night',
    venueName: 'CHI Health Center Omaha',
    city: 'Omaha, NE',
    eventDateIso: '2026-12-19T20:00:00-06:00',
    viewBox: ARENA_VIEWBOX,
    stagePolygon: boundsToPolygonPoints({
        topLeftX: STAGE_BOUNDS.left,
        topRightX: STAGE_BOUNDS.right,
        bottomRightX: STAGE_BOUNDS.right - 30,
        bottomLeftX: STAGE_BOUNDS.left + 30,
        topY: STAGE_BOUNDS.top,
        bottomY: STAGE_BOUNDS.bottom,
    }),
    sections: SECTIONS,
    listings: ALL_LISTINGS,
};