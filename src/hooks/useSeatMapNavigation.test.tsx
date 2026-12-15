import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createPriceBreakdown } from '../lib/dealScore';
import {
    DEFAULT_FILTER_STATE,
    type EnrichedSeatListing,
    type FilterState,
} from '../types/venue';
import { useSeatMapNavigation } from './useSeatMapNavigation';

const SEAT_DEFAULTS = {
    seatNumber: 1,
    sightlineFactor: 0.9,
    basePriceDollars: 200,
    dealScore: 8.0,
    relativePriceRatio: 0.9,
} as const;

const GRID_COORDS = {
    col1X: 100,
    col2X: 150,
    col3X: 200,
    row1Y: 100,
    row2Y: 140,
    driftedRowY: 130,
    relaxedSameRowMaxDeltaY: 35,
} as const;

const SEAT_NUMBERS = {
    first: 1,
    second: 2,
    third: 3,
} as const;

const FILTER_BUDGETS = {
    impossibleMaxDollars: 1,
    budgetMaxDollars: 120,
    expensiveBaseDollars: 500,
    budgetSeat1BaseDollars: 75,
    budgetSeat2BaseDollars: 80,
} as const;

const RECOVERY_COORDS = {
    expensiveX: 100,
    expensiveY: 100,
    budget1X: 120,
    budget2X: 170,
    budgetY: 140,
} as const;

const TAB_INDEX = {
    active: 0,
    inactive: -1,
} as const;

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
        seatNumber: rest.seatNumber ?? SEAT_DEFAULTS.seatNumber,
        isAvailable: rest.isAvailable ?? true,
        isAccessible: rest.isAccessible ?? false,
        isAisle: rest.isAisle ?? false,
        sightlineFactor: rest.sightlineFactor ?? SEAT_DEFAULTS.sightlineFactor,
        pricing:
            rest.pricing ?? createPriceBreakdown(SEAT_DEFAULTS.basePriceDollars),
        coordinates: { x, y },
        dealScore: rest.dealScore ?? SEAT_DEFAULTS.dealScore,
        dealTier: rest.dealTier ?? 'good',
        dealSummary: rest.dealSummary ?? 'Deal Score 8.0/10 — solid value.',
        relativePriceRatio:
            rest.relativePriceRatio ?? SEAT_DEFAULTS.relativePriceRatio,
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
        makeSeat({
            id: 's-1-1',
            x: GRID_COORDS.col1X,
            y: GRID_COORDS.row1Y,
            seatNumber: SEAT_NUMBERS.first,
        }),
        makeSeat({
            id: 's-1-2',
            x: GRID_COORDS.col2X,
            y: GRID_COORDS.row1Y,
            seatNumber: SEAT_NUMBERS.second,
        }),
        makeSeat({
            id: 's-1-3',
            x: GRID_COORDS.col3X,
            y: GRID_COORDS.row1Y,
            seatNumber: SEAT_NUMBERS.third,
        }),
        makeSeat({
            id: 's-2-1',
            x: GRID_COORDS.col1X,
            y: GRID_COORDS.row2Y,
            seatNumber: SEAT_NUMBERS.first,
        }),
        makeSeat({
            id: 's-2-2',
            x: GRID_COORDS.col2X,
            y: GRID_COORDS.row2Y,
            seatNumber: SEAT_NUMBERS.second,
        }),
        makeSeat({
            id: 's-2-3',
            x: GRID_COORDS.col3X,
            y: GRID_COORDS.row2Y,
            seatNumber: SEAT_NUMBERS.third,
        }),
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
        expect(result.current.getSeatTabIndex('s-1-1')).toBe(TAB_INDEX.active);
        expect(result.current.getSeatTabIndex('s-1-2')).toBe(TAB_INDEX.inactive);
        expect(result.current.getSeatTabIndex('s-2-2')).toBe(TAB_INDEX.inactive);
    });

    it('respects a valid selectedSeatId and falls back to first reachable seat when selectedSeatId is unreachable', () => {
        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
                selectedSeatId: 's-2-2',
            })
        );

        expect(result.current.activeSeatId).toBe('s-2-2');
        expect(result.current.getSeatTabIndex('s-2-2')).toBe(TAB_INDEX.active);
        expect(result.current.getSeatTabIndex('s-1-1')).toBe(TAB_INDEX.inactive);

        const soldSeat = makeSeat({
            id: 's-sold',
            x: GRID_COORDS.col2X,
            y: GRID_COORDS.row1Y,
            isAvailable: false,
        });
        const { result: fallbackResult } = renderHook(() =>
            useSeatMapNavigation({
                seats: [gridSeats[0], soldSeat],
                filters: DEFAULT_FILTER_STATE,
                selectedSeatId: 's-sold',
            })
        );

        expect(fallbackResult.current.activeSeatId).toBe('s-1-1');
    });

    it('sets activeSeatId to null when no seats are reachable and safely ignores map Home/End', () => {
        const impossibleFilters: FilterState = {
            ...DEFAULT_FILTER_STATE,
            maxAllInDollars: FILTER_BUDGETS.impossibleMaxDollars,
        };

        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: gridSeats,
                filters: impossibleFilters,
            })
        );

        expect(result.current.activeSeatId).toBeNull();
        expect(result.current.getSeatTabIndex('s-1-1')).toBe(TAB_INDEX.inactive);

        const homeEvent = makeFakeEvent('Home');
        act(() => {
            result.current.handleMapKeyDown(homeEvent);
        });
        expect(homeEvent.preventDefault).toHaveBeenCalledTimes(1);
        expect(result.current.activeSeatId).toBeNull();
    });

    it('moves roving focus with arrow keys, row wrapping, Home, and End and calls preventDefault', () => {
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
        expect(result.current.getSeatTabIndex('s-1-2')).toBe(TAB_INDEX.active);
        expect(result.current.getSeatTabIndex('s-1-1')).toBe(TAB_INDEX.inactive);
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

        // Wrap ArrowLeft from first seat to last seat
        const wrapLeftEvent = makeFakeEvent('ArrowLeft');
        act(() => {
            result.current.handleSeatKeyDown(gridSeats[0], wrapLeftEvent);
        });
        expect(result.current.activeSeatId).toBe('s-2-3');

        // Wrap ArrowRight from last seat back to first seat
        const wrapRightEvent = makeFakeEvent('ArrowRight');
        act(() => {
            result.current.handleSeatKeyDown(gridSeats[5], wrapRightEvent);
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

    it('forwards sameRowMaxDeltaY to horizontal row matching', () => {
        const angledSeats = [
            makeSeat({ id: 'left', x: GRID_COORDS.col1X, y: GRID_COORDS.row1Y }),
            makeSeat({ id: 'center', x: GRID_COORDS.col2X, y: GRID_COORDS.row1Y }),
            makeSeat({
                id: 'next-row-left',
                x: GRID_COORDS.col1X,
                y: GRID_COORDS.driftedRowY,
            }),
            makeSeat({
                id: 'right-drifted',
                x: GRID_COORDS.col3X,
                y: GRID_COORDS.driftedRowY,
            }),
        ];

        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: angledSeats,
                filters: DEFAULT_FILTER_STATE,
                sameRowMaxDeltaY: GRID_COORDS.relaxedSameRowMaxDeltaY,
            })
        );

        act(() => {
            result.current.handleSeatKeyDown(angledSeats[1], makeFakeEvent('ArrowRight'));
        });
        expect(result.current.activeSeatId).toBe('right-drifted');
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
            x: GRID_COORDS.col2X,
            y: GRID_COORDS.row1Y,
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
            x: GRID_COORDS.col2X,
            y: GRID_COORDS.row1Y,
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

    it('focusSeat focuses registered DOM element with preventScroll, defers if unmounted, and cancels stale pending focus', () => {
        const { result } = renderHook(() =>
            useSeatMapNavigation({
                seats: gridSeats,
                filters: DEFAULT_FILTER_STATE,
            })
        );

        const deferredFocusSpy = vi.fn();
        const deferredElement = { focus: deferredFocusSpy } as unknown as Element;

        act(() => {
            result.current.focusSeat('s-2-3');
        });
        expect(result.current.activeSeatId).toBe('s-2-3');
        expect(deferredFocusSpy).not.toHaveBeenCalled();

        act(() => {
            result.current.registerSeatElement('s-2-3')(deferredElement);
        });
        expect(deferredFocusSpy).toHaveBeenCalledTimes(1);
        expect(deferredFocusSpy).toHaveBeenCalledWith({ preventScroll: true });

        // Unmount s-2-3, request focus on unmounted s-2-1, then immediately move focus to mounted s-1-2:
        // registering s-2-1 later must NOT steal focus.
        const staleFocusSpy = vi.fn();
        const activeFocusSpy = vi.fn();
        act(() => {
            result.current.registerSeatElement('s-2-3')(null);
            result.current.registerSeatElement('s-1-2')({
                focus: activeFocusSpy,
            } as unknown as Element);
            result.current.focusSeat('s-2-1');
            result.current.focusSeat('s-1-2');
            result.current.registerSeatElement('s-2-1')({
                focus: staleFocusSpy,
            } as unknown as Element);
        });

        expect(activeFocusSpy).toHaveBeenCalledTimes(1);
        expect(activeFocusSpy).toHaveBeenCalledWith({ preventScroll: true });
        expect(staleFocusSpy).not.toHaveBeenCalled();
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

    it('recovers activeSeatId when filters exclude the focused seat, clear all seats, and restore seats', () => {
        const seats = [
            makeSeat({
                id: 'expensive-seat',
                x: RECOVERY_COORDS.expensiveX,
                y: RECOVERY_COORDS.expensiveY,
                pricing: createPriceBreakdown(FILTER_BUDGETS.expensiveBaseDollars),
            }),
            makeSeat({
                id: 'budget-seat-1',
                x: RECOVERY_COORDS.budget1X,
                y: RECOVERY_COORDS.budgetY,
                pricing: createPriceBreakdown(FILTER_BUDGETS.budgetSeat1BaseDollars),
            }),
            makeSeat({
                id: 'budget-seat-2',
                x: RECOVERY_COORDS.budget2X,
                y: RECOVERY_COORDS.budgetY,
                pricing: createPriceBreakdown(FILTER_BUDGETS.budgetSeat2BaseDollars),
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

        // Filter out only the focused seat -> recovers to closest budget seat
        rerender({
            filters: {
                ...DEFAULT_FILTER_STATE,
                maxAllInDollars: FILTER_BUDGETS.budgetMaxDollars,
            },
        });
        expect(result.current.activeSeatId).toBe('budget-seat-1');
        expect(onFocusSeatChange).toHaveBeenLastCalledWith(
            expect.objectContaining({ id: 'budget-seat-1' })
        );

        // Filter out ALL seats -> clears activeSeatId to null and notifies listener
        rerender({
            filters: {
                ...DEFAULT_FILTER_STATE,
                maxAllInDollars: FILTER_BUDGETS.impossibleMaxDollars,
            },
        });
        expect(result.current.activeSeatId).toBeNull();
        expect(onFocusSeatChange).toHaveBeenLastCalledWith(null);

        // Relax filters again -> restores activeSeatId to first reachable seat
        rerender({
            filters: DEFAULT_FILTER_STATE,
        });
        expect(result.current.activeSeatId).toBe('expensive-seat');
        expect(onFocusSeatChange).toHaveBeenLastCalledWith(
            expect.objectContaining({ id: 'expensive-seat' })
        );
    });
});
