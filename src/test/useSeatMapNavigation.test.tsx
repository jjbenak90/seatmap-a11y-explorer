import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSeatMapNavigation } from '../hooks/useSeatMapNavigation';
import { createPriceBreakdown } from '../lib/dealScore';
import {
    DEFAULT_FILTER_STATE,
    type EnrichedSeatListing,
    type FilterState,
} from '../types/venue';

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
        sectionId: rest.sectionId ?? 'SEC-FLR-A',
        sectionName: rest.sectionName ?? 'Floor A (Center)',
        row: rest.row ?? 'A',
        seatNumber: rest.seatNumber ?? 1,
        isAvailable: rest.isAvailable ?? true,
        isAccessible: rest.isAccessible ?? false,
        isAisle: rest.isAisle ?? false,
        sightlineFactor: rest.sightlineFactor ?? 0.9,
        pricing: rest.pricing ?? createPriceBreakdown(200),
        coordinates: { x, y },
        dealScore: rest.dealScore ?? 8.0,
        dealTier: rest.dealTier ?? 'good',
        dealSummary: rest.dealSummary ?? 'Deal Score 8.0/10 — solid value.',
        relativePriceRatio: rest.relativePriceRatio ?? 0.9,
    };
}

function makeFakeEvent(key: string) {
    return {
        key,
        preventDefault: vi.fn(),
    };
}

describe('useSeatMapNavigation', () => {
    const gridSeats: EnrichedSeatListing[] = [
        // Row y=100
        makeSeat({ id: 's-1-1', x: 100, y: 100, seatNumber: 1 }),
        makeSeat({ id: 's-1-2', x: 150, y: 100, seatNumber: 2 }),
        makeSeat({ id: 's-1-3', x: 200, y: 100, seatNumber: 3 }),
        // Row y=140
        makeSeat({ id: 's-2-1', x: 100, y: 140, seatNumber: 1 }),
        makeSeat({ id: 's-2-2', x: 150, y: 140, seatNumber: 2 }),
        makeSeat({ id: 's-2-3', x: 200, y: 140, seatNumber: 3 }),
    ];

    it('initializes activeSeatId to first reachable seat in reading order and assigns roving tabindex', () => {
        const unsortedSeats = [gridSeats[4], gridSeats[0], gridSeats[2], gridSeats[1]];
        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: unsortedSeats,
                filters: DEFAULT_FILTER_STATE,
            })
        );

        expect(result.current.activeSeatId).toBe('s-1-1');
        expect(result.current.getSeatTabIndex('s-1-1')).toBe(0);
        expect(result.current.getSeatTabIndex('s-1-2')).toBe(-1);
        expect(result.current.getSeatTabIndex('s-2-2')).toBe(-1);
    });

    it('respects a valid selectedSeatId as the initial active seat', () => {
        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                selectedSeatId: 's-2-2',
            })
        );

        expect(result.current.activeSeatId).toBe('s-2-2');
        expect(result.current.getSeatTabIndex('s-2-2')).toBe(0);
        expect(result.current.getSeatTabIndex('s-1-1')).toBe(-1);
    });

    it('sets activeSeatId to null when no seats are reachable', () => {
        const impossibleFilters: FilterState = {
            ...DEFAULT_FILTER_STATE,
            maxAllInDollars: 1,
        };

        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: gridSeats,
                filters: impossibleFilters,
            })
        );

        expect(result.current.activeSeatId).toBeNull();
        expect(result.current.getSeatTabIndex('s-1-1')).toBe(-1);
    });

    it('moves roving focus with arrow keys, Home, and End and calls preventDefault', () => {
        const onFocusSeatChange = vi.fn();
        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                onFocusSeatChange,
            })
        );

        const rightEvent = makeFakeEvent('ArrowRight');
        act(() => {
            result.current.handleSeatKeyDown(gridSeats[0], rightEvent);
        });
        expect(rightEvent.preventDefault).toHaveBeenCalledTimes(1);
        expect(result.current.activeSeatId).toBe('s-1-2');
        expect(result.current.getSeatTabIndex('s-1-2')).toBe(0);
        expect(result.current.getSeatTabIndex('s-1-1')).toBe(-1);
        expect(onFocusSeatChange).toHaveBeenLastCalledWith(
            expect.objectContaining({ id: 's-1-2' })
        );

        const downEvent = makeFakeEvent('ArrowDown');
        act(() => {
            result.current.handleSeatKeyDown(gridSeats[1], downEvent);
        });
        expect(downEvent.preventDefault).toHaveBeenCalledTimes(1);
        expect(result.current.activeSeatId).toBe('s-2-2');

        const leftEvent = makeFakeEvent('ArrowLeft');
        act(() => {
            result.current.handleSeatKeyDown(gridSeats[4], leftEvent);
        });
        expect(result.current.activeSeatId).toBe('s-2-1');

        const upEvent = makeFakeEvent('ArrowUp');
        act(() => {
            result.current.handleSeatKeyDown(gridSeats[3], upEvent);
        });
        expect(result.current.activeSeatId).toBe('s-1-1');

        const endEvent = makeFakeEvent('End');
        act(() => {
            result.current.handleSeatKeyDown(gridSeats[0], endEvent);
        });
        expect(endEvent.preventDefault).toHaveBeenCalledTimes(1);
        expect(result.current.activeSeatId).toBe('s-2-3');

        const homeEvent = makeFakeEvent('Home');
        act(() => {
            result.current.handleSeatKeyDown(gridSeats[5], homeEvent);
        });
        expect(homeEvent.preventDefault).toHaveBeenCalledTimes(1);
        expect(result.current.activeSeatId).toBe('s-1-1');
    });

    it('supports Home and End on handleMapKeyDown and ignores unrelated keys', () => {
        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
            })
        );

        const endEvent = makeFakeEvent('End');
        act(() => {
            result.current.handleMapKeyDown(endEvent);
        });
        expect(endEvent.preventDefault).toHaveBeenCalledTimes(1);
        expect(result.current.activeSeatId).toBe('s-2-3');

        const homeEvent = makeFakeEvent('Home');
        act(() => {
            result.current.handleMapKeyDown(homeEvent);
        });
        expect(homeEvent.preventDefault).toHaveBeenCalledTimes(1);
        expect(result.current.activeSeatId).toBe('s-1-1');

        const tabEvent = makeFakeEvent('Tab');
        act(() => {
            result.current.handleMapKeyDown(tabEvent);
            result.current.handleSeatKeyDown(gridSeats[0], tabEvent);
        });
        expect(tabEvent.preventDefault).not.toHaveBeenCalled();
        expect(result.current.activeSeatId).toBe('s-1-1');
    });

    it('triggers onSelectSeat on Enter and Space for available seats and updates activeSeatId', () => {
        const onSelectSeat = vi.fn();
        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                onSelectSeat,
            })
        );

        const enterEvent = makeFakeEvent('Enter');
        act(() => {
            result.current.handleSeatKeyDown(gridSeats[1], enterEvent);
        });
        expect(enterEvent.preventDefault).toHaveBeenCalledTimes(1);
        expect(result.current.activeSeatId).toBe('s-1-2');
        expect(onSelectSeat).toHaveBeenCalledWith(gridSeats[1]);

        const spaceEvent = makeFakeEvent(' ');
        act(() => {
            result.current.handleSeatKeyDown(gridSeats[4], spaceEvent);
        });
        expect(spaceEvent.preventDefault).toHaveBeenCalledTimes(1);
        expect(result.current.activeSeatId).toBe('s-2-2');
        expect(onSelectSeat).toHaveBeenCalledWith(gridSeats[4]);
    });

    it('does not select unavailable seats on Enter/Space when selectableOnly is true', () => {
        const soldSeat = makeSeat({
            id: 's-sold',
            x: 150,
            y: 100,
            isAvailable: false,
        });
        const seatsWithSold = [gridSeats[0], soldSeat, gridSeats[2]];
        const onSelectSeat = vi.fn();

        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: seatsWithSold,
                filters: DEFAULT_FILTER_STATE,
                onSelectSeat,
                selectableOnly: true,
            })
        );

        const enterEvent = makeFakeEvent('Enter');
        act(() => {
            result.current.handleSeatKeyDown(soldSeat, enterEvent);
        });

        expect(enterEvent.preventDefault).not.toHaveBeenCalled();
        expect(onSelectSeat).not.toHaveBeenCalled();
    });

    it('allows navigating to and activating unavailable seats when selectableOnly is false', () => {
        const soldSeat = makeSeat({
            id: 's-sold',
            x: 150,
            y: 100,
            isAvailable: false,
        });
        const seatsWithSold = [gridSeats[0], soldSeat, gridSeats[2]];
        const onSelectSeat = vi.fn();

        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: seatsWithSold,
                filters: DEFAULT_FILTER_STATE,
                onSelectSeat,
                selectableOnly: false,
            })
        );

        const rightEvent = makeFakeEvent('ArrowRight');
        act(() => {
            result.current.handleSeatKeyDown(gridSeats[0], rightEvent);
        });
        expect(result.current.activeSeatId).toBe('s-sold');

        const enterEvent = makeFakeEvent('Enter');
        act(() => {
            result.current.handleSeatKeyDown(soldSeat, enterEvent);
        });
        expect(enterEvent.preventDefault).toHaveBeenCalledTimes(1);
        expect(onSelectSeat).toHaveBeenCalledWith(soldSeat);
    });

    it('focusSeat focuses registered DOM element with preventScroll and defers if element mounts later', () => {
        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
            })
        );

        const focusSpy = vi.fn();
        const fakeElement = { focus: focusSpy } as unknown as Element;

        act(() => {
            result.current.focusSeat('s-2-3');
        });
        expect(result.current.activeSeatId).toBe('s-2-3');
        expect(focusSpy).not.toHaveBeenCalled();

        act(() => {
            result.current.registerSeatElement('s-2-3')(fakeElement);
        });

        expect(focusSpy).toHaveBeenCalledTimes(1);
        expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });

        act(() => {
            result.current.registerSeatElement('s-2-3')(null);
        });
        const secondFocusSpy = vi.fn();
        act(() => {
            result.current.registerSeatElement('s-1-2')({
                focus: secondFocusSpy,
            } as unknown as Element);
            result.current.focusSeat('s-1-2');
        });
        expect(secondFocusSpy).toHaveBeenCalledTimes(1);
        expect(secondFocusSpy).toHaveBeenCalledWith({ preventScroll: true });
    });

    it('ignores focusSeat calls for unknown seat IDs', () => {
        const onFocusSeatChange = vi.fn();
        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                onFocusSeatChange,
            })
        );

        act(() => {
            result.current.focusSeat('non-existent-seat');
        });

        expect(result.current.activeSeatId).toBe('s-1-1');
        expect(onFocusSeatChange).not.toHaveBeenCalled();
    });

    it('recovers activeSeatId when active filters exclude the currently focused seat', () => {
        const seats = [
            makeSeat({
                id: 'expensive-seat',
                x: 100,
                y: 100,
                pricing: createPriceBreakdown(500),
            }),
            makeSeat({
                id: 'budget-seat-1',
                x: 120,
                y: 140,
                pricing: createPriceBreakdown(75),
            }),
            makeSeat({
                id: 'budget-seat-2',
                x: 170,
                y: 140,
                pricing: createPriceBreakdown(80),
            }),
        ];

        const onFocusSeatChange = vi.fn();
        const { result, rerender } = renderHook(
            ({ filters }: { filters: FilterState }) =>
                useSeatMapNavigation({
                    seats,
                    filters,
                    onFocusSeatChange,
                }),
            { initialProps: { filters: DEFAULT_FILTER_STATE } }
        );

        act(() => {
            result.current.focusSeat('expensive-seat');
        });
        expect(result.current.activeSeatId).toBe('expensive-seat');

        rerender({
            filters: { ...DEFAULT_FILTER_STATE, maxAllInDollars: 120 },
        });

        expect(result.current.activeSeatId).toBe('budget-seat-1');
        expect(onFocusSeatChange).toHaveBeenLastCalledWith(
            expect.objectContaining({ id: 'budget-seat-1' })
        );
    });
});