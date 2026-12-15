import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveRegion } from './LiveRegion';
import { useLiveAnnouncement } from '../../hooks/useLiveAnnouncement';
import { createPriceBreakdown } from '../../lib/dealScore';
import type { EnrichedSeatListing } from '../../types/venue';

function makeSeat(
    overrides: Partial<EnrichedSeatListing> = {}
): EnrichedSeatListing {
    return {
        id: overrides.id ?? 'SEC-104-3-4',
        sectionId: overrides.sectionId ?? 'SEC-104',
        sectionName: overrides.sectionName ?? 'Lower Bowl 104 (West)',
        row: overrides.row ?? '3',
        seatNumber: overrides.seatNumber ?? 4,
        isAvailable: overrides.isAvailable ?? true,
        isAccessible: overrides.isAccessible ?? false,
        isAisle: overrides.isAisle ?? true,
        sightlineFactor: overrides.sightlineFactor ?? 0.88,
        pricing: overrides.pricing ?? createPriceBreakdown(130),
        coordinates: overrides.coordinates ?? { x: 281, y: 384 },
        dealScore: overrides.dealScore ?? 9.1,
        dealTier: overrides.dealTier ?? 'great',
        dealSummary:
            overrides.dealSummary ??
            'Deal Score 9.1/10 — 24% below section median (aisle seat).',
        relativePriceRatio: overrides.relativePriceRatio ?? 0.76,
    };
}

describe('LiveRegion', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.runOnlyPendingTimers();
        vi.useRealTimers();
    });

    it('renders container, polite status region, and assertive alert region with default id', async () => {
        render(
            <LiveRegion
                politeMessage="18 available seats shown on map."
                assertiveMessage=""
            />
        );

        const container = await screen.findByTestId('seatmap-live-region');
        const politeRegion = await screen.findByTestId('seatmap-live-region-polite');
        const assertiveRegion = await screen.findByTestId('seatmap-live-region-assertive');

        expect(container).toHaveAttribute('id', 'seatmap-live-region');
        expect(politeRegion).toHaveAttribute('role', 'status');
        expect(politeRegion).toHaveAttribute('aria-live', 'polite');
        expect(politeRegion).toHaveAttribute('aria-atomic', 'true');
        expect(politeRegion).toHaveTextContent('18 available seats shown on map.');

        expect(assertiveRegion).toHaveAttribute('role', 'alert');
        expect(assertiveRegion).toHaveAttribute('aria-live', 'assertive');
        expect(assertiveRegion).toHaveAttribute('aria-atomic', 'true');
        expect(assertiveRegion).toHaveTextContent('');
    });

    it('supports a custom id across container and child regions', async () => {
        render(
            <LiveRegion
                id="custom-seat-announcer"
                politeMessage="Seat 4 selected"
                assertiveMessage="No seats match filter"
            />
        );

        expect(await screen.findByTestId('custom-seat-announcer')).toHaveAttribute(
            'id',
            'custom-seat-announcer'
        );
        expect(
            await screen.findByTestId('custom-seat-announcer-polite')
        ).toHaveTextContent('Seat 4 selected');
        expect(
            await screen.findByTestId('custom-seat-announcer-assertive')
        ).toHaveTextContent('No seats match filter');
    });

    it('applies screen-reader-safe visually hidden styles without display:none or visibility:hidden', async () => {
        render(
            <LiveRegion
                politeMessage="Polite text"
                assertiveMessage="Assertive text"
            />
        );

        for (const testId of [
            'seatmap-live-region-polite',
            'seatmap-live-region-assertive',
        ]) {
            const el = await screen.findByTestId(testId);
            expect(el).toHaveStyle({
                position: 'absolute',
                width: '1px',
                height: '1px',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
            });
            expect(el).not.toHaveStyle({ display: 'none' });
            expect(el).not.toHaveStyle({ visibility: 'hidden' });
        }
    });

    it('updates live region text dynamically on rerender and clears when messages become empty', async () => {
        const { rerender } = render(
            <LiveRegion
                politeMessage="4 matching available seats out of 40 total available."
                assertiveMessage=""
            />
        );

        const politeRegion = await screen.findByTestId('seatmap-live-region-polite');
        const assertiveRegion = await screen.findByTestId('seatmap-live-region-assertive');

        expect(politeRegion).toHaveTextContent(
            '4 matching available seats out of 40 total available.'
        );
        expect(assertiveRegion).toHaveTextContent('');

        rerender(
            <LiveRegion
                politeMessage=""
                assertiveMessage="No available seats match the current filters. Adjust filters or reset to view all seats."
            />
        );

        expect(politeRegion).toHaveTextContent('');
        expect(assertiveRegion).toHaveTextContent(
            'No available seats match the current filters. Adjust filters or reset to view all seats.'
        );
    });

    it('integrates with useLiveAnnouncement for seat selections, filter counts, and duplicate re-announcements', async () => {
        const user = userEvent.setup({
            advanceTimers: vi.advanceTimersByTime.bind(vi),
        });

        function ConnectedHarness() {
            const { politeMessage, assertiveMessage, announceSeatSelection, announceFilterResults } =
                useLiveAnnouncement();
            const seat = makeSeat();

            return (
                <div>
                    <button
                        type="button"
                        onClick={() => announceSeatSelection(seat)}
                    >
                        Select Seat
                    </button>
                    <button
                        type="button"
                        onClick={() =>
                            announceFilterResults({
                                matchingCount: 0,
                                totalAvailableCount: 40,
                                hasActiveFilters: true,
                            })
                        }
                    >
                        Trigger Empty Filter
                    </button>
                    <LiveRegion
                        politeMessage={politeMessage}
                        assertiveMessage={assertiveMessage}
                    />
                </div>
            );
        }

        render(<ConnectedHarness />);

        const politeRegion = await screen.findByTestId('seatmap-live-region-polite');
        const assertiveRegion = await screen.findByTestId('seatmap-live-region-assertive');
        const selectBtn = await screen.findByRole('button', { name: 'Select Seat' });
        const emptyFilterBtn = await screen.findByRole('button', {
            name: 'Trigger Empty Filter',
        });

        await user.click(selectBtn);
        expect(politeRegion).toHaveTextContent(
            'Lower Bowl 104 (West), Row 3, Seat 4, $158.40 all-in. Deal Score 9.1/10 — 24% below section median (aisle seat).'
        );

        // Repeating exact same seat selection clears briefly then restores at 20ms
        await user.click(selectBtn);
        expect(politeRegion).toHaveTextContent('');

        act(() => {
            vi.advanceTimersByTime(20);
        });
        expect(politeRegion).toHaveTextContent(
            'Lower Bowl 104 (West), Row 3, Seat 4, $158.40 all-in. Deal Score 9.1/10 — 24% below section median (aisle seat).'
        );

        await user.click(emptyFilterBtn);
        expect(assertiveRegion).toHaveTextContent(
            'No available seats match the current filters. Adjust filters or reset to view all seats.'
        );
    });

    it('unmounts cleanly with active hook timers without console or timer leaks', () => {
        const { result, unmount } = renderHook(() => useLiveAnnouncement());
        const { unmount: unmountView } = render(
            <LiveRegion
                politeMessage={result.current.politeMessage}
                assertiveMessage={result.current.assertiveMessage}
            />
        );

        act(() => {
            result.current.announce('Duplicate check', 'polite');
        });
        act(() => {
            result.current.announce('Duplicate check', 'polite');
        });

        expect(() => {
            unmountView();
            unmount();
        }).not.toThrow();
    });
});