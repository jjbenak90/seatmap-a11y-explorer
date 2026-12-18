import { formatCentsToDollars } from '../../lib/dealScore';
import type {
	DealTier,
	EnrichedSeatListing,
	SeatStatus,
} from '../../types/venue';

const DEAL_TIER_LABEL: Record<DealTier, string> = {
	great: 'Great deal',
	good: 'Good deal',
	fair: 'Fair price',
	'above-market': 'Above median price',
};

const STATUS_LABEL: Record<SeatStatus, string> = {
	available: 'Available',
	sold: 'Sold',
	'filtered-out': 'Filtered out',
};

const DEAL_SCORE_DECIMAL_PLACES = 1;
const MAX_DEAL_SCORE = 10;

export function buildSeatAriaLabel(
	seat: EnrichedSeatListing,
	status: SeatStatus
): string {
	const allInPrice = formatCentsToDollars(seat.pricing.allInPriceCents);
	const attributes: string[] = [];

	if (seat.isAccessible) {
		attributes.push('Wheelchair accessible');
	}
	if (seat.isAisle) {
		attributes.push('Aisle seat');
	}

	const parts = [
		`${seat.sectionName}, Row ${seat.row}, Seat ${seat.seatNumber}`,
		STATUS_LABEL[status],
		`${allInPrice} all-in`,
		`${DEAL_TIER_LABEL[seat.dealTier]} (${seat.dealScore.toFixed(DEAL_SCORE_DECIMAL_PLACES)} out of ${MAX_DEAL_SCORE})`,
		...attributes,
	];

	return `${parts.join(', ')}.`;
}
