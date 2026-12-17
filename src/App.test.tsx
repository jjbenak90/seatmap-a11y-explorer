import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { MOCK_ARENA_EVENT } from './data/mockVenueEvents';
import { enrichListingsWithDealScores } from './lib/dealScore';
import { filterListings } from './lib/filters';
import { DEFAULT_FILTER_STATE } from './types/venue';

const ENRICHED_SEATS = enrichListingsWithDealScores(MOCK_ARENA_EVENT.listings);
const TOTAL_AVAILABLE_COUNT = ENRICHED_SEATS.filter(
    (seat) => seat.isAvailable
).length;

function setRangeInputValue(input: HTMLInputElement, value: number) {
    const nativeSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
    )?.set;
    nativeSetter?.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('App integration & keyboard/screen-reader accessibility', () => {
    it('renders all major landmarks, event header, empty details panel, and mounted LiveRegion', () => {
        render(<App />);

        expect(
            screen.getByRole('heading', {
                level: 1,
                name: MOCK_ARENA_EVENT.title,
            })
        ).toBeInTheDocument();
        expect(
            screen.getByRole('region', { name: 'Seat filter controls' })
        ).toBeInTheDocument();
        expect(
            screen.getByRole('application', {
                name: /Interactive arena seating map/i,
            })
        ).toBeInTheDocument();
        expect(
            screen.getByRole('complementary', { name: 'Selected seat details' })
        ).toBeInTheDocument();
        expect(screen.getByTestId('seatmap-live-region-polite')).toBeInTheDocument();
        expect(
            screen.getByTestId('seatmap-live-region-assertive')
        ).toBeInTheDocument();
        expect(screen.getByTestId('filter-match-summary')).toHaveTextContent(
            `Showing ${TOTAL_AVAILABLE_COUNT} of ${TOTAL_AVAILABLE_COUNT} available seats`
        );
    });

    it('maintains exactly one roving tabindex="0" seat on initial render and navigates with arrows/Home/End', async () => {
        const user = userEvent.setup();
        render(<App />);

        const map = screen.getByRole('application', {
            name: /Interactive arena seating map/i,
        });
        const seatButtons = within(map).getAllByRole('button');
        const tabbable = seatButtons.filter(
            (seat) => seat.getAttribute('tabindex') === '0'
        );
        expect(tabbable).toHaveLength(1);

        const initialSeat = tabbable[0];
        initialSeat.focus();
        expect(initialSeat).toHaveFocus();

        await user.keyboard('{ArrowRight}');
        const rightSeat = document.activeElement as HTMLElement;
        expect(rightSeat).not.toBe(initialSeat);
        expect(rightSeat).toHaveAttribute('tabindex', '0');
        expect(initialSeat).toHaveAttribute('tabindex', '-1');

        await user.keyboard('{End}');
        const endSeat = document.activeElement as HTMLElement;
        expect(endSeat).toHaveAttribute('tabindex', '0');

        await user.keyboard('{Home}');
        expect(document.activeElement).toBe(initialSeat);
    });

    it('selects a seat via keyboard Enter, updates SeatDetailsPanel, announces politely, and toggles off via Space', async () => {
        const user = userEvent.setup();
        render(<App />);

        const map = screen.getByRole('application', {
            name: /Interactive arena seating map/i,
        });
        const targetSeat = within(map)
            .getAllByRole('button')
            .find((seat) => seat.getAttribute('tabindex') === '0')!;

        targetSeat.focus();
        await user.keyboard('{Enter}');

        expect(targetSeat).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByTestId('seat-details-heading')).toBeInTheDocument();
        expect(screen.getByTestId('seat-price-breakdown')).toBeInTheDocument();

        const politeRegion = screen.getByTestId('seatmap-live-region-polite');
        expect(politeRegion.textContent).toMatch(/all-in\. Deal Score/i);

        await user.keyboard(' ');
        expect(targetSeat).toHaveAttribute('aria-pressed', 'false');
        expect(screen.getByTestId('seat-details-empty')).toBeInTheDocument();
        expect(politeRegion).toHaveTextContent('Seat selection cleared.');
    });

    it('confirms a selected seat from SeatDetailsPanel and clears both confirmation and selection', async () => {
        const user = userEvent.setup();
        render(<App initialSelectedSeatId="SEC-104-3-1" />);

        const confirmButton = screen.getByTestId('seat-confirm-button');
        await user.click(confirmButton);

        expect(screen.getByTestId('seat-confirmation-banner')).toHaveTextContent(
            /Confirmed: Lower Bowl 104 \(West\), Row 3, Seat 1/i
        );
        expect(screen.getByTestId('seatmap-live-region-polite')).toHaveTextContent(
            /Confirmed Lower Bowl 104 \(West\), Row 3, Seat 1/i
        );

        await user.click(screen.getByTestId('seat-clear-button'));
        expect(screen.queryByTestId('seat-confirmation-banner')).toBeNull();
        expect(screen.getByTestId('seat-details-empty')).toBeInTheDocument();
        expect(screen.getByTestId('seatmap-live-region-polite')).toHaveTextContent(
            'Seat selection cleared.'
        );
    });

    it('filters seats, clears an excluded selection, triggers assertive zero-match alert, and resets cleanly', async () => {
        const user = userEvent.setup();
        render(<App initialSelectedSeatId="SEC-FLR-A-A-1" />);

        const sectionSelect = screen.getByRole('combobox', { name: 'Section' });
        const accessibleCheckbox = screen.getByRole('checkbox', {
            name: 'Wheelchair accessible only',
        });
        const maxPriceSlider = screen.getByRole('slider', {
            name: /Max all-in price/i,
        }) as HTMLInputElement;

        await user.selectOptions(sectionSelect, 'SEC-104');
        const expectedInSection = filterListings(ENRICHED_SEATS, {
            ...DEFAULT_FILTER_STATE,
            sectionIds: ['SEC-104'],
        }).length;
        expect(screen.getByTestId('filter-match-summary')).toHaveTextContent(
            `Showing ${expectedInSection} of ${TOTAL_AVAILABLE_COUNT} available seats`
        );
        expect(screen.getByTestId('seat-details-empty')).toBeInTheDocument();

        // Combine strict filters to reach zero matches -> assertive LiveRegion alert
        await user.click(accessibleCheckbox);
        setRangeInputValue(maxPriceSlider, 50);

        expect(screen.getByTestId('filter-match-summary')).toHaveTextContent(
            `Showing 0 of ${TOTAL_AVAILABLE_COUNT} available seats`
        );
        expect(
            screen.getByTestId('seatmap-live-region-assertive')
        ).toHaveTextContent(/No available seats match the current filters/i);

        await user.click(screen.getByRole('button', { name: 'Reset filters' }));
        expect(screen.getByTestId('filter-match-summary')).toHaveTextContent(
            `Showing ${TOTAL_AVAILABLE_COUNT} of ${TOTAL_AVAILABLE_COUNT} available seats`
        );
        expect(
            screen.getByTestId('seatmap-live-region-assertive')
        ).toHaveTextContent('');
    });

    it('blocks selecting sold seats while keeping accessible names descriptive across every seat button', async () => {
        const user = userEvent.setup();
        render(<App />);

        const soldSeat = screen.getByTestId('seat-node-SEC-FLR-A-A-2');
        expect(soldSeat).toHaveAttribute('aria-disabled', 'true');
        expect(soldSeat).toHaveAttribute('data-seat-status', 'sold');

        await user.click(soldSeat);
        expect(screen.getByTestId('seat-details-empty')).toBeInTheDocument();

        const map = screen.getByRole('application', {
            name: /Interactive arena seating map/i,
        });
        for (const seat of within(map).getAllByRole('button')) {
            expect(seat.getAttribute('aria-label')?.trim().length).toBeGreaterThan(
                0
            );
        }
    });
});