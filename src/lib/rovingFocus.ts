import type {
	EnrichedSeatListing,
	FilterState,
	SeatStatus,
} from '../types/venue';
import { getSeatStatus } from './filters';

export type SeatNavigationKey =
	'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End';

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

const DEFAULT_SAME_ROW_MAX_DELTA_Y = 24;
const COORDINATE_JITTER_TOLERANCE = 2;
const ROW_BAND_TOLERANCE = 12;

const DIRECTIONAL_SCORING_WEIGHTS = {
	horizontalCrossAxis: 4,
	verticalPrimaryAxis: 2,
} as const;

export function isSeatNavigationKey(key: string): key is SeatNavigationKey {
	return (
		key === 'ArrowLeft' ||
		key === 'ArrowRight' ||
		key === 'ArrowUp' ||
		key === 'ArrowDown' ||
		key === 'Home' ||
		key === 'End'
	);
}

function getReachableSeats(
	seats: EnrichedSeatListing[],
	filters: FilterState,
	selectableOnly: boolean
): EnrichedSeatListing[] {
	if (!selectableOnly) {
		return seats;
	}

	return seats.filter(
		(seat) =>
			getSeatStatus(seat, filters) === ('available' satisfies SeatStatus)
	);
}

/**
 * Sorts seats into a deterministic reading order: groups seats into horizontal
 * row bands (within ROW_BAND_TOLERANCE SVG units so slight cross-section vertical
 * offsets stay on the same visual row), then sorts each band left-to-right by x,
 * breaking coordinate ties by seat ID.
 */
export function sortSeatsInReadingOrder(
	seats: EnrichedSeatListing[]
): EnrichedSeatListing[] {
	if (seats.length <= 1) {
		return [...seats];
	}

	const byY = [...seats].sort((a, b) => {
		const dy = a.coordinates.y - b.coordinates.y;
		if (dy !== 0) return dy;
		const dx = a.coordinates.x - b.coordinates.x;
		if (dx !== 0) return dx;
		return a.id.localeCompare(b.id);
	});

	const bands: EnrichedSeatListing[][] = [];
	let currentBand: EnrichedSeatListing[] = [byY[0]];
	let bandAnchorY = byY[0].coordinates.y;

	for (let i = 1; i < byY.length; i++) {
		const seat = byY[i];
		if (seat.coordinates.y - bandAnchorY <= ROW_BAND_TOLERANCE) {
			currentBand.push(seat);
		} else {
			bands.push(currentBand);
			currentBand = [seat];
			bandAnchorY = seat.coordinates.y;
		}
	}
	bands.push(currentBand);

	return bands.flatMap((band) =>
		band.sort((a, b) => {
			const dx = a.coordinates.x - b.coordinates.x;
			if (Math.abs(dx) > COORDINATE_JITTER_TOLERANCE) return dx;
			return a.id.localeCompare(b.id);
		})
	);
}

/**
 * Picks the closest candidate seat in a target direction using weighted
 * primary/secondary axis distance so 2D seating grids feel natural.
 */
function pickDirectionalCandidate(
	current: EnrichedSeatListing,
	candidates: EnrichedSeatListing[],
	direction: 'left' | 'right' | 'up' | 'down',
	sameRowMaxDeltaY: number
): EnrichedSeatListing | null {
	const filtered = candidates.filter((candidate) => {
		if (candidate.id === current.id) return false;

		const dx = candidate.coordinates.x - current.coordinates.x;
		const dy = candidate.coordinates.y - current.coordinates.y;

		switch (direction) {
			case 'left':
				return (
					dx < -COORDINATE_JITTER_TOLERANCE &&
					Math.abs(dy) <= sameRowMaxDeltaY
				);
			case 'right':
				return (
					dx > COORDINATE_JITTER_TOLERANCE &&
					Math.abs(dy) <= sameRowMaxDeltaY
				);
			case 'up':
				return dy < -COORDINATE_JITTER_TOLERANCE;
			case 'down':
				return dy > COORDINATE_JITTER_TOLERANCE;
		}
	});

	if (filtered.length === 0) {
		return null;
	}

	let bestSeat = filtered[0];
	let bestScore = Number.POSITIVE_INFINITY;

	for (const candidate of filtered) {
		const dx = Math.abs(candidate.coordinates.x - current.coordinates.x);
		const dy = Math.abs(candidate.coordinates.y - current.coordinates.y);

		// Penalize cross-axis drift so moving up/down favors seats aligned with current.x,
		// and moving left/right favors seats on the same row y.
		const score =
			direction === 'left' || direction === 'right'
				? dx + dy * DIRECTIONAL_SCORING_WEIGHTS.horizontalCrossAxis
				: dy * DIRECTIONAL_SCORING_WEIGHTS.verticalPrimaryAxis + dx;

		if (score < bestScore) {
			bestScore = score;
			bestSeat = candidate;
		}
	}

	return bestSeat;
}

function findClosestReachableSeat(
	origin: EnrichedSeatListing,
	reachable: EnrichedSeatListing[]
): EnrichedSeatListing {
	let closest = reachable[0];
	let bestDistanceSq = Number.POSITIVE_INFINITY;

	for (const candidate of reachable) {
		const dx = candidate.coordinates.x - origin.coordinates.x;
		const dy = candidate.coordinates.y - origin.coordinates.y;
		const distanceSq = dx * dx + dy * dy;

		if (distanceSq < bestDistanceSq) {
			bestDistanceSq = distanceSq;
			closest = candidate;
		}
	}

	return closest;
}

function findWrappedHorizontalSeat(
	reachable: EnrichedSeatListing[],
	currentSeatId: string,
	key: 'ArrowLeft' | 'ArrowRight'
): EnrichedSeatListing | null {
	const currentIndex = reachable.findIndex(
		(seat) => seat.id === currentSeatId
	);
	if (currentIndex === -1) {
		return null;
	}

	const offset = key === 'ArrowRight' ? 1 : -1;
	const wrappedIndex =
		(currentIndex + offset + reachable.length) % reachable.length;
	return reachable[wrappedIndex];
}

/**
 * Computes the next seat ID for roving tabindex keyboard navigation.
 * Guarantees the returned ID is always present in `reachable` (or null
 * if no reachable seats exist).
 */
export function getNextFocusedSeatId({
	seats,
	filters,
	currentSeatId,
	key,
	selectableOnly = true,
	sameRowMaxDeltaY = DEFAULT_SAME_ROW_MAX_DELTA_Y,
}: RovingFocusOptions): string | null {
	const reachable = sortSeatsInReadingOrder(
		getReachableSeats(seats, filters, selectableOnly)
	);

	if (reachable.length === 0) {
		return null;
	}

	if (key === 'Home') {
		return reachable[0].id;
	}

	if (key === 'End') {
		return reachable[reachable.length - 1].id;
	}

	const reachableCurrent = reachable.find(
		(seat) => seat.id === currentSeatId
	);
	const currentSeat =
		reachableCurrent ?? seats.find((seat) => seat.id === currentSeatId);

	if (!currentSeat) {
		return reachable[0].id;
	}

	const directionMap: Record<
		Exclude<SeatNavigationKey, 'Home' | 'End'>,
		'left' | 'right' | 'up' | 'down'
	> = {
		ArrowLeft: 'left',
		ArrowRight: 'right',
		ArrowUp: 'up',
		ArrowDown: 'down',
	};

	const nextSeat = pickDirectionalCandidate(
		currentSeat,
		reachable,
		directionMap[key],
		sameRowMaxDeltaY
	);

	if (nextSeat) {
		return nextSeat.id;
	}

	if (reachableCurrent && (key === 'ArrowLeft' || key === 'ArrowRight')) {
		const wrappedSeat = findWrappedHorizontalSeat(
			reachable,
			reachableCurrent.id,
			key
		);
		if (wrappedSeat) {
			return wrappedSeat.id;
		}
	}

	// Stay put only if currentSeat is itself still reachable; otherwise snap
	// to the spatially closest reachable seat so focus never lands on a filtered seat.
	return reachableCurrent
		? reachableCurrent.id
		: findClosestReachableSeat(currentSeat, reachable).id;
}
