import {
	useRovingFocus2D,
	type SpatialItem,
} from '@jjbenak/accessible-ui-primitives';
import { useCallback, useMemo } from 'react';
import { getSeatStatus } from '../lib/filters';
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

interface SpatialSeatNode extends SpatialItem {
	seat: EnrichedSeatListing;
}

function toSpatialSeatNode(seat: EnrichedSeatListing): SpatialSeatNode {
	return {
		id: seat.id,
		x: seat.coordinates.x,
		y: seat.coordinates.y,
		seat,
	};
}

/**
 * Seat-map domain adapter over `@jjbenak/accessible-ui-primitives`'s
 * `useRovingFocus2D` hook, mapping seat SVG coordinates and filter status into
 * generic 2D spatial roving focus.
 */
export function useSeatMapNavigation({
	seats,
	filters,
	selectedSeatId = null,
	onSelectSeat,
	onFocusSeatChange,
	selectableOnly = true,
	sameRowMaxDeltaY,
}: UseSeatMapNavigationOptions): UseSeatMapNavigationResult {
	const spatialNodes = useMemo(() => seats.map(toSpatialSeatNode), [seats]);

	const spatialNodeById = useMemo(
		() => new Map(spatialNodes.map((node) => [node.id, node])),
		[spatialNodes]
	);

	const isReachable = useMemo(() => {
		if (!selectableOnly) {
			return undefined;
		}
		return (node: SpatialSeatNode) =>
			getSeatStatus(node.seat, filters) === 'available';
	}, [filters, selectableOnly]);

	const handleActivate = useCallback(
		(node: SpatialSeatNode) => {
			onSelectSeat?.(node.seat);
		},
		[onSelectSeat]
	);

	const handleFocusChange = useCallback(
		(node: SpatialSeatNode | null) => {
			onFocusSeatChange?.(node?.seat ?? null);
		},
		[onFocusSeatChange]
	);

	const {
		activeItemId,
		focusItem,
		getItemTabIndex,
		registerItemElement,
		handleItemKeyDown,
		handleContainerKeyDown,
	} = useRovingFocus2D({
		items: spatialNodes,
		isReachable,
		selectedId: selectedSeatId,
		onActivate: handleActivate,
		onFocusChange: handleFocusChange,
		sameRowMaxDeltaY,
	});

	const handleSeatKeyDown = useCallback(
		(
			seat: EnrichedSeatListing,
			event: { key: string; preventDefault: () => void }
		) => {
			const node =
				spatialNodeById.get(seat.id) ?? toSpatialSeatNode(seat);
			handleItemKeyDown(node, event);
		},
		[handleItemKeyDown, spatialNodeById]
	);

	return {
		activeSeatId: activeItemId,
		focusSeat: focusItem,
		getSeatTabIndex: getItemTabIndex,
		registerSeatElement: registerItemElement,
		handleSeatKeyDown,
		handleMapKeyDown: handleContainerKeyDown,
	};
}
