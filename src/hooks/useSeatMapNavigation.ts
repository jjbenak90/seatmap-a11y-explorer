import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSeatStatus } from '../lib/filters';
import {
    getNextFocusedSeatId,
    isSeatNavigationKey,
    sortSeatsInReadingOrder,
} from '../lib/rovingFocus';
import type { EnrichedSeatListing, FilterState } from '../types/venue';

export interface UseSeatMapNavigationOptions {
    /** All seats in the active event */
    seats: EnrichedSeatListing[];
    /** Current filter state used to determine seat availability/reachability */
    filters: FilterState;
    /** Currently selected seat ID (if any) */
    selectedSeatId?: string | null;
    /** Called when a user activates/selects a seat via keyboard (Enter/Space) */
    onSelectSeat?: (seat: EnrichedSeatListing) => void;
    /** Called whenever active roving focus moves to a seat */
    onFocusSeatChange?: (seat: EnrichedSeatListing | null) => void;
    /** When true, arrow/Home/End keys only focus available, filter-matching seats */
    selectableOnly?: boolean;
    /** Maximum vertical SVG delta allowed for horizontal row movement */
    sameRowMaxDeltaY?: number;
}

export interface UseSeatMapNavigationResult {
    /** Seat ID currently holding the roving tabindex="0" slot */
    activeSeatId: string | null;
    /** Explicitly moves roving focus and DOM focus to a target seat ID */
    focusSeat: (seatId: string) => void;
    /** Returns roving tabindex (0 for active seat, -1 for others) */
    getSeatTabIndex: (seatId: string) => 0 | -1;
    /** Ref callback registrable on each interactive seat DOM element */
    registerSeatElement: (seatId: string) => (element: Element | null) => void;
    /** KeyDown handler for individual seat elements */
    handleSeatKeyDown: (
        seat: EnrichedSeatListing,
        event: {
            key: string;
            preventDefault: () => void;
        }
    ) => void;
    /** KeyDown handler for the seat-map container (e.g., Home/End entry or fallback) */
    handleMapKeyDown: (event: {
        key: string;
        preventDefault: () => void;
    }) => void;
}

type FocusableElement = Element & {
    focus?: (options?: FocusOptions) => void;
};

function focusElementIfPossible(element: Element | undefined): boolean {
    const focusable = element as FocusableElement | undefined;
    if (!focusable?.focus) {
        return false;
    }
    focusable.focus({ preventScroll: true });
    return true;
}

export function useSeatMapNavigation({
    seats,
    filters,
    selectedSeatId = null,
    onSelectSeat,
    onFocusSeatChange,
    selectableOnly = true,
    sameRowMaxDeltaY,
}: UseSeatMapNavigationOptions): UseSeatMapNavigationResult {
    const seatById = useMemo(
        () => new Map(seats.map((seat) => [seat.id, seat])),
        [seats]
    );

    const reachableSeats = useMemo(() => {
        const base = selectableOnly
            ? seats.filter((seat) => getSeatStatus(seat, filters) === 'available')
            : seats;
        return sortSeatsInReadingOrder(base);
    }, [seats, filters, selectableOnly]);

    const initialSeatId = useMemo(() => {
        if (selectedSeatId && reachableSeats.some((s) => s.id === selectedSeatId)) {
            return selectedSeatId;
        }
        return reachableSeats[0]?.id ?? null;
    }, [selectedSeatId, reachableSeats]);

    const [activeSeatId, setActiveSeatId] = useState<string | null>(initialSeatId);
    const elementMapRef = useRef(new Map<string, Element>());
    const pendingFocusSeatIdRef = useRef<string | null>(null);

    const moveFocusToSeatId = useCallback(
        (targetSeatId: string | null, shouldFocusDom: boolean) => {
            setActiveSeatId(targetSeatId);
            const targetSeat = targetSeatId ? seatById.get(targetSeatId) ?? null : null;
            onFocusSeatChange?.(targetSeat);

            pendingFocusSeatIdRef.current = null;
            if (!shouldFocusDom || !targetSeatId) {
                return;
            }

            if (!focusElementIfPossible(elementMapRef.current.get(targetSeatId))) {
                pendingFocusSeatIdRef.current = targetSeatId;
            }
        },
        [onFocusSeatChange, seatById]
    );

    // Keep activeSeatId valid when filters change and exclude the current seat.
    useEffect(() => {
        if (reachableSeats.length === 0) {
            if (activeSeatId !== null) {
                setActiveSeatId(null);
                onFocusSeatChange?.(null);
            }
            return;
        }

        const isStillReachable =
            activeSeatId !== null &&
            reachableSeats.some((seat) => seat.id === activeSeatId);

        if (!isStillReachable) {
            const nextFallbackId =
                getNextFocusedSeatId({
                    seats,
                    filters,
                    currentSeatId: activeSeatId,
                    key: 'ArrowDown',
                    selectableOnly,
                    sameRowMaxDeltaY,
                }) ?? reachableSeats[0].id;

            setActiveSeatId(nextFallbackId);
            onFocusSeatChange?.(seatById.get(nextFallbackId) ?? null);
        }
    }, [
        activeSeatId,
        filters,
        onFocusSeatChange,
        reachableSeats,
        sameRowMaxDeltaY,
        seatById,
        seats,
        selectableOnly,
    ]);

    // Flush any DOM focus request that arrived before the target element mounted.
    useEffect(() => {
        const pendingId = pendingFocusSeatIdRef.current;
        if (!pendingId || pendingId !== activeSeatId) {
            return;
        }

        if (focusElementIfPossible(elementMapRef.current.get(pendingId))) {
            pendingFocusSeatIdRef.current = null;
        }
    }, [activeSeatId, reachableSeats]);

    const focusSeat = useCallback(
        (seatId: string) => {
            if (!seatById.has(seatId)) {
                return;
            }
            moveFocusToSeatId(seatId, true);
        },
        [moveFocusToSeatId, seatById]
    );

    const getSeatTabIndex = useCallback(
        (seatId: string): 0 | -1 => {
            if (activeSeatId === seatId) {
                return 0;
            }
            if (activeSeatId === null && reachableSeats[0]?.id === seatId) {
                return 0;
            }
            return -1;
        },
        [activeSeatId, reachableSeats]
    );

    const registerSeatElement = useCallback(
        (seatId: string) => (element: Element | null) => {
            if (element) {
                elementMapRef.current.set(seatId, element);
                if (
                    pendingFocusSeatIdRef.current === seatId &&
                    focusElementIfPossible(element)
                ) {
                    pendingFocusSeatIdRef.current = null;
                }
            } else {
                elementMapRef.current.delete(seatId);
            }
        },
        []
    );

    const handleSeatKeyDown = useCallback(
        (
            seat: EnrichedSeatListing,
            event: { key: string; preventDefault: () => void }
        ) => {
            if (isSeatNavigationKey(event.key)) {
                event.preventDefault();
                const nextSeatId = getNextFocusedSeatId({
                    seats,
                    filters,
                    currentSeatId: seat.id,
                    key: event.key,
                    selectableOnly,
                    sameRowMaxDeltaY,
                });
                moveFocusToSeatId(nextSeatId, true);
                return;
            }

            if (event.key === 'Enter' || event.key === ' ') {
                const status = getSeatStatus(seat, filters);
                if (selectableOnly && status !== 'available') {
                    return;
                }
                event.preventDefault();
                setActiveSeatId(seat.id);
                onSelectSeat?.(seat);
            }
        },
        [
            filters,
            moveFocusToSeatId,
            onSelectSeat,
            sameRowMaxDeltaY,
            seats,
            selectableOnly,
        ]
    );

    const handleMapKeyDown = useCallback(
        (event: { key: string; preventDefault: () => void }) => {
            if (event.key === 'Home' || event.key === 'End') {
                event.preventDefault();
                const targetSeatId = getNextFocusedSeatId({
                    seats,
                    filters,
                    currentSeatId: activeSeatId,
                    key: event.key,
                    selectableOnly,
                    sameRowMaxDeltaY,
                });
                moveFocusToSeatId(targetSeatId, true);
            }
        },
        [
            activeSeatId,
            filters,
            moveFocusToSeatId,
            sameRowMaxDeltaY,
            seats,
            selectableOnly,
        ]
    );

    return {
        activeSeatId,
        focusSeat,
        getSeatTabIndex,
        registerSeatElement,
        handleSeatKeyDown,
        handleMapKeyDown,
    };
}