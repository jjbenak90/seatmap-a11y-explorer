import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPriceBreakdown } from '../lib/dealScore';
import type { EnrichedSeatListing } from '../types/venue';
import { useLiveAnnouncement } from './useLiveAnnouncement';

const TIMING = {
	reannounceDelayMs: 20,
} as const;

const SEAT_FIXTURE_DEFAULTS = {
	seatNumber: 3,
	sightlineFactor: 0.92,
	basePriceDollars: 240,
	coordX: 478,
	coordY: 338,
	dealScore: 8.8,
	relativePriceRatio: 0.82,
} as const;

const SELECTION_TEST_SEATS = {
	fractionalSeatNumber: 4,
	fractionalBaseDollars: 130,
	wholeDollarSeatNumber: 1,
	wholeDollarBaseDollars: 150,
} as const;

const FILTER_COUNTS = {
	totalAvailable: 40,
	pluralMatch: 5,
	singularMatch: 1,
	zeroMatch: 0,
} as const;

function makeEnrichedSeat(
	overrides: Partial<EnrichedSeatListing> = {}
): EnrichedSeatListing {
	return {
		id: overrides.id ?? 'SEC-FLR-A-B-3',
		sectionId: overrides.sectionId ?? 'SEC-FLR-A',
		sectionName: overrides.sectionName ?? 'Floor A (Center)',
		row: overrides.row ?? 'B',
		seatNumber: overrides.seatNumber ?? SEAT_FIXTURE_DEFAULTS.seatNumber,
		isAvailable: overrides.isAvailable ?? true,
		isAccessible: overrides.isAccessible ?? false,
		isAisle: overrides.isAisle ?? false,
		sightlineFactor:
			overrides.sightlineFactor ?? SEAT_FIXTURE_DEFAULTS.sightlineFactor,
		pricing:
			overrides.pricing ??
			createPriceBreakdown(SEAT_FIXTURE_DEFAULTS.basePriceDollars),
		coordinates: overrides.coordinates ?? {
			x: SEAT_FIXTURE_DEFAULTS.coordX,
			y: SEAT_FIXTURE_DEFAULTS.coordY,
		},
		dealScore: overrides.dealScore ?? SEAT_FIXTURE_DEFAULTS.dealScore,
		dealTier: overrides.dealTier ?? 'great',
		dealSummary:
			overrides.dealSummary ??
			'Deal Score 8.8/10 — 18% below section median (prime sightline).',
		relativePriceRatio:
			overrides.relativePriceRatio ??
			SEAT_FIXTURE_DEFAULTS.relativePriceRatio,
	};
}

describe('useLiveAnnouncement', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.runOnlyPendingTimers();
		vi.useRealTimers();
	});

	it('delegates announce, clearAnnouncements, and duplicate re-announcement to the shared base hook', () => {
		const { result } = renderHook(() => useLiveAnnouncement());

		expect(result.current.politeMessage).toBe('');
		expect(result.current.assertiveMessage).toBe('');

		act(() => {
			result.current.announce('  Section Floor A selected.  ');
			result.current.announce('  Zero seats available.  ', 'assertive');
		});
		expect(result.current.politeMessage).toBe('Section Floor A selected.');
		expect(result.current.assertiveMessage).toBe('Zero seats available.');

		act(() => {
			result.current.announce('Section Floor A selected.', 'polite');
		});
		expect(result.current.politeMessage).toBe('');

		act(() => {
			vi.advanceTimersByTime(TIMING.reannounceDelayMs);
		});
		expect(result.current.politeMessage).toBe('Section Floor A selected.');

		act(() => {
			result.current.clearAnnouncements();
		});
		expect(result.current.politeMessage).toBe('');
		expect(result.current.assertiveMessage).toBe('');
	});

	it('formats announceFilterResults for singular, plural, filtered, unfiltered, and zero matches', () => {
		const { result } = renderHook(() => useLiveAnnouncement());

		act(() => {
			result.current.announceFilterResults({
				matchingCount: FILTER_COUNTS.totalAvailable,
				totalAvailableCount: FILTER_COUNTS.totalAvailable,
				hasActiveFilters: false,
			});
		});
		expect(result.current.politeMessage).toBe(
			'40 available seats shown on map.'
		);

		act(() => {
			result.current.announceFilterResults({
				matchingCount: FILTER_COUNTS.singularMatch,
				totalAvailableCount: FILTER_COUNTS.singularMatch,
				hasActiveFilters: false,
			});
		});
		expect(result.current.politeMessage).toBe(
			'1 available seat shown on map.'
		);

		act(() => {
			result.current.announceFilterResults({
				matchingCount: FILTER_COUNTS.singularMatch,
				totalAvailableCount: FILTER_COUNTS.totalAvailable,
				hasActiveFilters: true,
			});
		});
		expect(result.current.politeMessage).toBe(
			'1 matching available seat out of 40 total available.'
		);

		act(() => {
			result.current.announceFilterResults({
				matchingCount: FILTER_COUNTS.pluralMatch,
				totalAvailableCount: FILTER_COUNTS.totalAvailable,
				hasActiveFilters: true,
			});
		});
		expect(result.current.politeMessage).toBe(
			'5 matching available seats out of 40 total available.'
		);

		act(() => {
			result.current.announceFilterResults({
				matchingCount: FILTER_COUNTS.zeroMatch,
				totalAvailableCount: FILTER_COUNTS.totalAvailable,
				hasActiveFilters: true,
			});
		});
		expect(result.current.assertiveMessage).toBe(
			'No available seats match the current filters. Adjust filters or reset to view all seats.'
		);
	});

	it('formats announceSeatSelection for fractional and whole-dollar prices, or clears when null', () => {
		const { result } = renderHook(() => useLiveAnnouncement());
		const fractionalSeat = makeEnrichedSeat({
			sectionName: 'Lower Bowl 104 (West)',
			row: '3',
			seatNumber: SELECTION_TEST_SEATS.fractionalSeatNumber,
			pricing: createPriceBreakdown(
				SELECTION_TEST_SEATS.fractionalBaseDollars
			),
			dealSummary:
				'Deal Score 9.1/10 — 24% below section median (aisle seat).',
		});

		act(() => {
			result.current.announceSeatSelection(fractionalSeat);
		});
		expect(result.current.politeMessage).toBe(
			'Lower Bowl 104 (West), Row 3, Seat 4, $158.40 all-in. Deal Score 9.1/10 — 24% below section median (aisle seat).'
		);

		const wholeDollarSeat = makeEnrichedSeat({
			sectionName: 'Floor A (Center)',
			row: '1',
			seatNumber: SELECTION_TEST_SEATS.wholeDollarSeatNumber,
			pricing: createPriceBreakdown(
				SELECTION_TEST_SEATS.wholeDollarBaseDollars
			),
			dealSummary: 'Deal Score 9.2/10 — 15% below section median.',
		});

		act(() => {
			result.current.announceSeatSelection(wholeDollarSeat);
		});
		expect(result.current.politeMessage).toBe(
			'Floor A (Center), Row 1, Seat 1, $182 all-in. Deal Score 9.2/10 — 15% below section median.'
		);

		act(() => {
			result.current.announceSeatSelection(null);
		});
		expect(result.current.politeMessage).toBe('Seat selection cleared.');
	});
});
