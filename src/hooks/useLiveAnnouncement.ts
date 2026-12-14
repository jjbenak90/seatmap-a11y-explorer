import { useCallback, useEffect, useRef, useState } from 'react';
import { formatCentsToDollars } from '../lib/dealScore';
import type { EnrichedSeatListing } from '../types/venue';

export type AnnouncementPoliteness = 'polite' | 'assertive';

export interface LiveAnnouncementState {
    politeMessage: string;
    assertiveMessage: string;
}

export interface UseLiveAnnouncementResult {
    politeMessage: string;
    assertiveMessage: string;
    announce: (message: string, politeness?: AnnouncementPoliteness) => void;
    announceFilterResults: (params: {
        matchingCount: number;
        totalAvailableCount: number;
        hasActiveFilters: boolean;
    }) => void;
    announceSeatSelection: (seat: EnrichedSeatListing | null) => void;
    clearAnnouncements: () => void;
}

/**
 * Manages ARIA live-region messages for screen readers.
 * Re-announcing an identical string is nudged through a brief clear cycle
 * so assistive technologies reliably speak repeated updates.
 */
export function useLiveAnnouncement(): UseLiveAnnouncementResult {
    const [politeMessage, setPoliteMessage] = useState('');
    const [assertiveMessage, setAssertiveMessage] = useState('');

    const timeoutRef = useRef<number | null>(null);
    const lastPoliteRef = useRef('');
    const lastAssertiveRef = useRef('');

    const clearScheduledReset = useCallback(() => {
        if (timeoutRef.current !== null) {
            window.clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }
    }, []);

    useEffect(() => {
        return () => {
            clearScheduledReset();
        };
    }, [clearScheduledReset]);

    const setChannelMessage = useCallback(
        (
            message: string,
            politeness: AnnouncementPoliteness,
            setter: (next: string) => void,
            lastRef: { current: string }
        ) => {
            const normalized = message.trim();
            clearScheduledReset();

            if (!normalized) {
                lastRef.current = '';
                setter('');
                return;
            }

            if (lastRef.current === normalized) {
                setter('');
                timeoutRef.current = window.setTimeout(() => {
                    lastRef.current = normalized;
                    setter(normalized);
                    timeoutRef.current = null;
                }, 20);
                return;
            }

            lastRef.current = normalized;
            setter(normalized);

            if (politeness === 'assertive') {
                timeoutRef.current = window.setTimeout(() => {
                    timeoutRef.current = null;
                }, 20);
            }
        },
        [clearScheduledReset]
    );

    const announce = useCallback(
        (message: string, politeness: AnnouncementPoliteness = 'polite') => {
            if (politeness === 'assertive') {
                setChannelMessage(
                    message,
                    'assertive',
                    setAssertiveMessage,
                    lastAssertiveRef
                );
                return;
            }

            setChannelMessage(message, 'polite', setPoliteMessage, lastPoliteRef);
        },
        [setChannelMessage]
    );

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

            const allInFormatted = formatCentsToDollars(seat.pricing.allInPriceCents);
            const summary = `${seat.sectionName}, Row ${seat.row}, Seat ${seat.seatNumber}, ${allInFormatted} all-in. ${seat.dealSummary}`;
            announce(summary, 'polite');
        },
        [announce]
    );

    const clearAnnouncements = useCallback(() => {
        clearScheduledReset();
        lastPoliteRef.current = '';
        lastAssertiveRef.current = '';
        setPoliteMessage('');
        setAssertiveMessage('');
    }, [clearScheduledReset]);

    return {
        politeMessage,
        assertiveMessage,
        announce,
        announceFilterResults,
        announceSeatSelection,
        clearAnnouncements,
    };
}