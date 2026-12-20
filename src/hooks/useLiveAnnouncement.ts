import {
	useLiveAnnouncement as useBaseLiveAnnouncement,
	type AnnouncementPoliteness,
	type LiveAnnouncementState,
	type UseLiveAnnouncementResult as BaseUseLiveAnnouncementResult,
} from '@jjbenak/accessible-ui-primitives';
import { useCallback } from 'react';
import { formatCentsToDollars } from '../lib/dealScore';
import type { EnrichedSeatListing } from '../types/venue';

export type { AnnouncementPoliteness, LiveAnnouncementState };

export interface UseLiveAnnouncementResult extends BaseUseLiveAnnouncementResult {
	announceFilterResults: (params: {
		matchingCount: number;
		totalAvailableCount: number;
		hasActiveFilters: boolean;
	}) => void;
	announceSeatSelection: (seat: EnrichedSeatListing | null) => void;
}

/**
 * Composes `@jjbenak/accessible-ui-primitives`'s `useLiveAnnouncement` with
 * seat-map domain announcement formatters for filter counts and seat selection.
 */
export function useLiveAnnouncement(): UseLiveAnnouncementResult {
	const { politeMessage, assertiveMessage, announce, clearAnnouncements } =
		useBaseLiveAnnouncement();

	const announceFilterResults = useCallback(
		({
			matchingCount,
			totalAvailableCount,
			hasActiveFilters,
		}: {
			matchingCount: number;
			totalAvailableCount: number;
			hasActiveFilters: boolean;
		}) => {
			if (matchingCount === 0) {
				announce(
					'No available seats match the current filters. Adjust filters or reset to view all seats.',
					'assertive'
				);
				return;
			}

			const seatWord = matchingCount === 1 ? 'seat' : 'seats';
			const scopeText = hasActiveFilters
				? `${matchingCount} matching available ${seatWord} out of ${totalAvailableCount} total available.`
				: `${matchingCount} available ${seatWord} shown on map.`;

			announce(scopeText, 'polite');
		},
		[announce]
	);

	const announceSeatSelection = useCallback(
		(seat: EnrichedSeatListing | null) => {
			if (!seat) {
				announce('Seat selection cleared.', 'polite');
				return;
			}

			const allInFormatted = formatCentsToDollars(
				seat.pricing.allInPriceCents
			);
			const summary = `${seat.sectionName}, Row ${seat.row}, Seat ${seat.seatNumber}, ${allInFormatted} all-in. ${seat.dealSummary}`;
			announce(summary, 'polite');
		},
		[announce]
	);

	return {
		politeMessage,
		assertiveMessage,
		announce,
		announceFilterResults,
		announceSeatSelection,
		clearAnnouncements,
	};
}
