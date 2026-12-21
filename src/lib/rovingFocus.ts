import {
	getNextFocusedItemId,
	isSpatialNavigationKey,
	sortItemsInReadingOrder,
	type SpatialItem,
	type SpatialNavigationKey,
} from '@jjbenak/accessible-ui-primitives';
import type {
	EnrichedSeatListing,
	FilterState,
	SeatStatus,
} from '../types/venue';
import { getSeatStatus } from './filters';

export type SeatNavigationKey = SpatialNavigationKey;

export interface RovingFocusOptions {
	/** All seats in the current event */
	seats: EnrichedSeatListing[];
	/** Currently active filter state */
	filters: FilterState;
	/** ID of the currently focused seat (if any) */
	currentSeatId: string | null;
	/** Keyboard navigation key pressed */
	key: SeatNavigationKey;
	/**
	 * When true, arrow/Home/End keys only focus seats that are currently
	 * selectable ('available'). When false, all seats remain reachable.
	 */
	selectableOnly?: boolean;
	/**
	 * Maximum vertical distance (in SVG units) allowed when matching seats on
	 * the same horizontal row for ArrowLeft / ArrowRight.
	 */
	sameRowMaxDeltaY?: number;
}

interface SpatialSeatItem extends SpatialItem {
	seat: EnrichedSeatListing;
}

function toSpatialSeatItem(seat: EnrichedSeatListing): SpatialSeatItem {
	return {
		id: seat.id,
		x: seat.coordinates.x,
		y: seat.coordinates.y,
		seat,
	};
}

export const isSeatNavigationKey = isSpatialNavigationKey;

/**
 * Sorts seats into deterministic visual reading order by delegating 2D row
 * banding and coordinate tie-breaking to `@jjbenak/accessible-ui-primitives`.
 */
export function sortSeatsInReadingOrder(
	seats: EnrichedSeatListing[]
): EnrichedSeatListing[] {
	return sortItemsInReadingOrder(seats.map(toSpatialSeatItem)).map(
		(entry) => entry.seat
	);
}

/**
 * Computes the next seat ID for roving tabindex keyboard navigation by adapting
 * seat coordinates and filter availability to `getNextFocusedItemId`.
 */
export function getNextFocusedSeatId({
	seats,
	filters,
	currentSeatId,
	key,
	selectableOnly = true,
	sameRowMaxDeltaY,
}: RovingFocusOptions): string | null {
	return getNextFocusedItemId({
		items: seats.map(toSpatialSeatItem),
		currentId: currentSeatId,
		key,
		isReachable: selectableOnly
			? (entry) =>
					getSeatStatus(entry.seat, filters) ===
					('available' satisfies SeatStatus)
			: undefined,
		sameRowMaxDeltaY,
	});
}
