import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLiveAnnouncement } from '../hooks/useLiveAnnouncement';
import { createPriceBreakdown } from '../lib/dealScore';
import type { EnrichedSeatListing } from '../types/venue';

function makeEnrichedSeat(
    overrides: Partial<EnrichedSeatListing> = {}
): EnrichedSeatListing {
    return {
        id: overrides.id ?? 'SEC-FLR-A-B-3',
        sectionId: overrides.sectionId ?? 'SEC-FLR-A',
        sectionName: overrides.sectionName ?? 'Floor A (Center)',
        row: overrides.row ?? 'B',
        seatNumber: overrides.seatNumber ?? 3,
        isAvailable: overrides.isAvailable ?? true,
        isAccessible: overrides.isAccessible ?? false,
        isAisle: overrides.isAisle ?? false,
        sightlineFactor: overrides.sightlineFactor ?? 0.92,
        pricing: overrides.pricing ?? createPriceBreakdown(240),
        coordinates: overrides.coordinates ?? { x: 478, y: 338 },
        dealScore: overrides.dealScore ?? 8.8,
        dealTier: overrides.dealTier ?? 'great',
        dealSummary:
            overrides.dealSummary ??
            'Deal Score 8.8/10 — 18% below section median (prime sightline).',
        relativePriceRatio: overrides.relativePriceRatio ?? 0.82,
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

    it('initializes both polite and assertive channels as empty strings', () => {
        const { result } = renderHook(() => useLiveAnnouncement());

        expect(result.current.politeMessage).toBe('');
        expect(result.current.assertiveMessage).toBe('');
    });

    it('routes polite and assertive announcements independently and trims whitespace', () => {
        const { result } = renderHook(() => useLiveAnnouncement());

        act(() => {
            result.current.announce('  Section Floor A selected.  ');
            result.current.announce('  Zero seats available.  ', 'assertive');
        });

        expect(result.current.politeMessage).toBe('Section Floor A selected.');
        expect(result.current.assertiveMessage).toBe('Zero seats available.');
    });

    it('clears the target channel when given an empty or whitespace-only message', () => {
        const { result } = renderHook(() => useLiveAnnouncement());

        act(() => {
            result.current.announce('Initial polite notice', 'polite');
            result.current.announce('Initial assertive notice', 'assertive');
        });
        expect(result.current.politeMessage).toBe('Initial polite notice');
        expect(result.current.assertiveMessage).toBe('Initial assertive notice');

        act(() => {
            result.current.announce('   \n\t  ', 'polite');
            result.current.announce('', 'assertive');
        });

        expect(result.current.politeMessage).toBe('');
        expect(result.current.assertiveMessage).toBe('');
    });

    it('cycles duplicate polite messages through an empty clear before restoring after 20ms', () => {
        const { result } = renderHook(() => useLiveAnnouncement());
        const message = '12 matching available seats out of 40 total available.';

        act(() => {
            result.current.announce(message, 'polite');
        });
        expect(result.current.politeMessage).toBe(message);

        act(() => {
            result.current.announce(message, 'polite');
        });
        // Temporarily cleared so screen readers detect a fresh DOM text node insertion
        expect(result.current.politeMessage).toBe('');

        act(() => {
            vi.advanceTimersByTime(19);
        });
        expect(result.current.politeMessage).toBe('');

        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(result.current.politeMessage).toBe(message);
    });

    it('cancels a pending duplicate-reset timer if a newer announcement arrives early', () => {
        const { result } = renderHook(() => useLiveAnnouncement());

        act(() => {
            result.current.announce('First message', 'polite');
        });
        act(() => {
            result.current.announce('First message', 'polite');
        });
        expect(result.current.politeMessage).toBe('');

        act(() => {
            vi.advanceTimersByTime(10);
            result.current.announce('Second message', 'polite');
        });
        expect(result.current.politeMessage).toBe('Second message');

        // Advancing past the original 20ms mark must not overwrite with stale 'First message'
        act(() => {
            vi.advanceTimersByTime(25);
        });
        expect(result.current.politeMessage).toBe('Second message');
    });

    it('formats announceFilterResults for singular, plural, filtered, unfiltered, and zero matches', () => {
        const { result } = renderHook(() => useLiveAnnouncement());

        // Unfiltered plural
        act(() => {
            result.current.announceFilterResults({
                matchingCount: 40,
                totalAvailableCount: 40,
                hasActiveFilters: false,
            });
        });
        expect(result.current.politeMessage).toBe(
            '40 available seats shown on map.'
        );

        // Filtered singular ("seat")
        act(() => {
            result.current.announceFilterResults({
                matchingCount: 1,
                totalAvailableCount: 40,
                hasActiveFilters: true,
            });
        });
        expect(result.current.politeMessage).toBe(
            '1 matching available seat out of 40 total available.'
        );

        // Filtered plural ("seats")
        act(() => {
            result.current.announceFilterResults({
                matchingCount: 5,
                totalAvailableCount: 40,
                hasActiveFilters: true,
            });
        });
        expect(result.current.politeMessage).toBe(
            '5 matching available seats out of 40 total available.'
        );

        // Zero matches -> assertive alert
        act(() => {
            result.current.announceFilterResults({
                matchingCount: 0,
                totalAvailableCount: 40,
                hasActiveFilters: true,
            });
        });
        expect(result.current.assertiveMessage).toBe(
            'No available seats match the current filters. Adjust filters or reset to view all seats.'
        );
    });

    it('formats announceSeatSelection with all-in price and dealSummary, or clears when null', () => {
        const { result } = renderHook(() => useLiveAnnouncement());
        const seat = makeEnrichedSeat({
            sectionName: 'Lower Bowl 104 (West)',
            row: '3',
            seatNumber: 4,
            pricing: createPriceBreakdown(130), // $130 + $23.40 + $5 = $158.40
            dealSummary: 'Deal Score 9.1/10 — 24% below section median (aisle seat).',
        });

        act(() => {
            result.current.announceSeatSelection(seat);
        });
        expect(result.current.politeMessage).toBe(
            'Lower Bowl 104 (West), Row 3, Seat 4, $158.40 all-in. Deal Score 9.1/10 — 24% below section median (aisle seat).'
        );

        act(() => {
            result.current.announceSeatSelection(null);
        });
        expect(result.current.politeMessage).toBe('Seat selection cleared.');
    });

    it('clears both channels and resets duplicate tracking via clearAnnouncements', () => {
        const { result } = renderHook(() => useLiveAnnouncement());

        act(() => {
            result.current.announce('Polite text', 'polite');
            result.current.announce('Assertive text', 'assertive');
        });

        act(() => {
            result.current.clearAnnouncements();
        });

        expect(result.current.politeMessage).toBe('');
        expect(result.current.assertiveMessage).toBe('');

        // Because lastPoliteRef was reset, setting 'Polite text' again updates immediately
        // without going through a 20ms blank cycle.
        act(() => {
            result.current.announce('Polite text', 'polite');
        });
        expect(result.current.politeMessage).toBe('Polite text');
    });

    it('cleans up pending timers cleanly on unmount without warnings', () => {
        const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
        const { result, unmount } = renderHook(() => useLiveAnnouncement());

        act(() => {
            result.current.announce('Repeat me', 'polite');
        });
        act(() => {
            result.current.announce('Repeat me', 'polite');
        });

        unmount();
        expect(clearTimeoutSpy).toHaveBeenCalled();
        clearTimeoutSpy.mockRestore();
    });
});