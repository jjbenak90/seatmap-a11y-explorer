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
	it('renders skip link, major landmarks, event header, empty details panel, and mounted LiveRegion', async () => {
		render(<App />);

		const skipLink = await screen.findByRole('link', {
			name: 'Skip to interactive seat map',
		});
		expect(skipLink).toHaveAttribute('href', '#arena-seat-map');
		expect(skipLink).toHaveClass('focus:fixed');
		expect(
			await screen.findByRole('heading', {
				level: 1,
				name: MOCK_ARENA_EVENT.title,
			})
		).toBeInTheDocument();
		expect(
			await screen.findByRole('region', { name: 'Seat filter controls' })
		).toBeInTheDocument();
		expect(
			await screen.findByRole('region', { name: 'Arena seating chart' })
		).toBeInTheDocument();
		expect(
			await screen.findByRole('application', {
				name: /Interactive arena seating map/i,
			})
		).toBeInTheDocument();
		expect(
			await screen.findByRole('complementary', {
				name: 'Selected seat details',
			})
		).toBeInTheDocument();
		expect(
			await screen.findByTestId('seatmap-live-region-polite')
		).toBeInTheDocument();
		expect(
			await screen.findByTestId('seatmap-live-region-assertive')
		).toBeInTheDocument();
		expect(
			await screen.findByTestId('filter-match-summary')
		).toHaveTextContent(
			`Showing ${TOTAL_AVAILABLE_COUNT} of ${TOTAL_AVAILABLE_COUNT} available seats`
		);
	});

	it('moves DOM focus straight to the active seat and previews its details when activating the skip link', async () => {
		const user = userEvent.setup();
		render(<App />);

		const skipLink = await screen.findByRole('link', {
			name: 'Skip to interactive seat map',
		});
		await user.click(skipLink);

		const activeSeat = await screen.findByRole('button', {
			name: /Lower Bowl 104 \(West\), Row 1, Seat 2/i,
		});
		expect(document.activeElement).toBe(activeSeat);
		expect(
			await screen.findByRole('heading', {
				level: 2,
				name: 'Lower Bowl 104 (West)',
			})
		).toBeInTheDocument();
		expect(await screen.findByText('Row 1, Seat 2')).toBeInTheDocument();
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
		expect(
			await screen.findByRole('heading', {
				level: 2,
				name: 'Lower Bowl 104 (West)',
			})
		).toBeInTheDocument();
		expect(await screen.findByText('Row 1, Seat 2')).toBeInTheDocument();

		await user.keyboard('{ArrowRight}');
		const rightSeat = document.activeElement as HTMLElement;
		expect(rightSeat).not.toBe(initialSeat);
		expect(rightSeat).toHaveAttribute('tabindex', '0');
		expect(initialSeat).toHaveAttribute('tabindex', '-1');
		expect(await screen.findByText('Row 1, Seat 3')).toBeInTheDocument();

		await user.keyboard('{End}');
		const endSeat = document.activeElement as HTMLElement;
		expect(endSeat).toHaveAttribute('tabindex', '0');

		await user.keyboard('{Home}');
		expect(document.activeElement).toBe(initialSeat);
	});

	it('selects a seat via keyboard Enter (showing map checkmark and banner), announces politely, and toggles off via Space', async () => {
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
		expect(targetSeat.textContent).toContain('✓');
		expect(screen.getByTestId('seat-details-heading')).toBeInTheDocument();
		expect(screen.getByTestId('seat-price-breakdown')).toBeInTheDocument();

		const banner = screen.getByTestId('seat-confirmation-banner');
		expect(banner).not.toHaveAttribute('role', 'status');
		expect(banner).toHaveTextContent(
			/Selected: Lower Bowl 104 \(West\), Row 1, Seat 2/i
		);

		const politeRegion = screen.getByTestId('seatmap-live-region-polite');
		expect(politeRegion.textContent).toMatch(
			/Selected Lower Bowl 104 \(West\), Row 1, Seat 2 for .* all-in\./i
		);

		await user.keyboard(' ');
		expect(targetSeat).toHaveAttribute('aria-pressed', 'false');
		expect(screen.queryByTestId('seat-confirmation-banner')).toBeNull();
		// Focused seat stays previewed in SeatDetailsPanel after deselecting on the map
		expect(
			await screen.findByRole('heading', {
				level: 2,
				name: 'Lower Bowl 104 (West)',
			})
		).toBeInTheDocument();
		expect(await screen.findByText('Row 1, Seat 2')).toBeInTheDocument();
		expect(politeRegion).toHaveTextContent('Seat selection cleared.');
	});

	it('selects a focused seat from SeatDetailsPanel (marking the map seat and banner) and clears cleanly', async () => {
		const user = userEvent.setup();
		render(<App />);

		const map = screen.getByRole('application', {
			name: /Interactive arena seating map/i,
		});
		const firstSeat = within(map)
			.getAllByRole('button')
			.find((seat) => seat.getAttribute('tabindex') === '0')!;

		// Focus previews details without marking the seat selected yet
		firstSeat.focus();
		expect(firstSeat).toHaveAttribute('aria-pressed', 'false');
		expect(screen.queryByTestId('seat-confirmation-banner')).toBeNull();

		const selectBtn = await screen.findByRole('button', {
			name: /Select Seat \(/i,
		});
		await user.click(selectBtn);

		// Selecting via the panel button marks the seat on the map AND shows the banner
		expect(firstSeat).toHaveAttribute('aria-pressed', 'true');
		expect(firstSeat.textContent).toContain('✓');
		const confirmationBanner = screen.getByTestId(
			'seat-confirmation-banner'
		);
		expect(confirmationBanner).not.toHaveAttribute('role', 'status');
		expect(confirmationBanner).toHaveTextContent(
			/Selected: Lower Bowl 104 \(West\), Row 1, Seat 2/i
		);
		expect(
			screen.getByTestId('seatmap-live-region-polite')
		).toHaveTextContent(/Selected Lower Bowl 104 \(West\), Row 1, Seat 2/i);

		await user.click(
			await screen.findByRole('button', { name: 'Clear selection' })
		);
		expect(firstSeat).toHaveAttribute('aria-pressed', 'false');
		expect(screen.queryByTestId('seat-confirmation-banner')).toBeNull();
		expect(screen.getByTestId('seat-details-empty')).toBeInTheDocument();
		expect(
			screen.getByTestId('seatmap-live-region-polite')
		).toHaveTextContent('Seat selection cleared.');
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
			expect(
				seat.getAttribute('aria-label')?.trim().length
			).toBeGreaterThan(0);
		}
	});

	it('opens the shortcuts modal from the header trigger, marks background inert, and restores focus on Escape', async () => {
		const user = userEvent.setup();
		const { container } = render(<App />);

		const trigger = await screen.findByRole('button', {
			name: 'Keyboard shortcuts & legend',
		});
		expect(trigger).toHaveAttribute('aria-keyshortcuts', '?');

		await user.click(trigger);

		const dialog = await screen.findByRole('dialog', {
			name: 'Keyboard Shortcuts & Visual Legend',
		});
		expect(dialog).toHaveAttribute('aria-modal', 'true');
		expect(container).toHaveAttribute('inert');

		await user.keyboard('{Escape}');

		expect(screen.queryByRole('dialog')).toBeNull();
		expect(container).not.toHaveAttribute('inert');
		expect(document.activeElement).toBe(trigger);
	});

	it('opens the shortcuts modal via global ? from a focused SVG seat and restores seat focus and focus ring on Escape', async () => {
		const user = userEvent.setup();
		render(<App />);

		const skipLink = await screen.findByRole('link', {
			name: 'Skip to interactive seat map',
		});
		await user.click(skipLink);

		const activeSeat = await screen.findByRole('button', {
			name: /Lower Bowl 104 \(West\), Row 1, Seat 2/i,
		});
		expect(document.activeElement).toBe(activeSeat);
		expect(
			await within(activeSeat).findByTestId('seat-focus-ring')
		).toBeInTheDocument();

		await user.keyboard('?');

		expect(
			await screen.findByRole('dialog', {
				name: 'Keyboard Shortcuts & Visual Legend',
			})
		).toBeInTheDocument();

		await user.keyboard('{Escape}');

		expect(screen.queryByRole('dialog')).toBeNull();
		expect(document.activeElement).toBe(activeSeat);
		expect(
			await within(activeSeat).findByTestId('seat-focus-ring')
		).toBeInTheDocument();
	});

	it('ignores the global ? shortcut when focus is inside an editable form control', async () => {
		const user = userEvent.setup();
		render(<App />);

		const sectionSelect = await screen.findByRole('combobox', {
			name: 'Section',
		});
		sectionSelect.focus();
		await user.keyboard('?');
		expect(screen.queryByRole('dialog')).toBeNull();

		const maxPriceSlider = await screen.findByRole('slider', {
			name: /Max all-in price/i,
		});
		maxPriceSlider.focus();
		await user.keyboard('?');
		expect(screen.queryByRole('dialog')).toBeNull();
	});
});
