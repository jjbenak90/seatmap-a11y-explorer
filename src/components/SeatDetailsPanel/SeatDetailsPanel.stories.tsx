import { LiveRegion } from '@jjbenak/accessible-ui-primitives';
import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { expect, fn, userEvent } from 'storybook/test';
import { MOCK_ARENA_EVENT } from '../../data/mockVenueEvents';
import { useLiveAnnouncement } from '../../hooks/useLiveAnnouncement';
import {
	createPriceBreakdown,
	enrichListingsWithDealScores,
	formatCentsToDollars,
} from '../../lib/dealScore';
import type { EnrichedSeatListing } from '../../types/venue';
import { SeatDetailsPanel } from './SeatDetailsPanel';

const ENRICHED_SEATS = enrichListingsWithDealScores(MOCK_ARENA_EVENT.listings);

const GREAT_ACCESSIBLE_AISLE_SEAT: EnrichedSeatListing = ENRICHED_SEATS.find(
	(seat) => seat.id === 'SEC-104-3-1'
) ?? {
	id: 'SEC-104-3-1',
	sectionId: 'SEC-104',
	sectionName: 'Lower Bowl 104 (West)',
	row: '3',
	seatNumber: 1,
	isAvailable: true,
	isAccessible: true,
	isAisle: true,
	sightlineFactor: 0.78,
	pricing: createPriceBreakdown(155),
	coordinates: { x: 155, y: 384 },
	dealScore: 8.6,
	dealTier: 'great',
	dealSummary:
		'Deal Score 8.6/10 — 11% below section median (aisle seat, ADA accessible).',
	relativePriceRatio: 0.89,
};

const ABOVE_MARKET_STANDARD_SEAT: EnrichedSeatListing = ENRICHED_SEATS.find(
	(seat) => seat.id === 'SEC-FLR-A-A-6'
) ?? {
	id: 'SEC-FLR-A-A-6',
	sectionId: 'SEC-FLR-A',
	sectionName: 'Floor A (Center)',
	row: 'A',
	seatNumber: 6,
	isAvailable: true,
	isAccessible: false,
	isAisle: false,
	sightlineFactor: 0.9,
	pricing: createPriceBreakdown(360),
	coordinates: { x: 610, y: 300 },
	dealScore: 4.5,
	dealTier: 'above-market',
	dealSummary:
		'Deal Score 4.5/10 — 28% above section median (prime sightline).',
	relativePriceRatio: 1.28,
};

const GOOD_DEAL_AISLE_SEAT: EnrichedSeatListing =
	ENRICHED_SEATS.find((seat) => seat.id === 'SEC-208-C-4') ??
	GREAT_ACCESSIBLE_AISLE_SEAT;

const DEMO_SEATS: readonly EnrichedSeatListing[] = [
	GREAT_ACCESSIBLE_AISLE_SEAT,
	GOOD_DEAL_AISLE_SEAT,
	ABOVE_MARKET_STANDARD_SEAT,
];

function InteractiveSeatDetailsWrapper({
	initialSeat = GREAT_ACCESSIBLE_AISLE_SEAT,
}: {
	initialSeat?: EnrichedSeatListing | null;
}) {
	const [selectedSeat, setSelectedSeat] =
		useState<EnrichedSeatListing | null>(initialSeat);
	const [confirmedSeat, setConfirmedSeat] =
		useState<EnrichedSeatListing | null>(null);
	const { politeMessage, assertiveMessage, announce, announceSeatSelection } =
		useLiveAnnouncement();

	const handleChooseSeat = (seat: EnrichedSeatListing) => {
		setSelectedSeat(seat);
		setConfirmedSeat(null);
		announceSeatSelection(seat);
	};

	const handleClear = () => {
		setSelectedSeat(null);
		setConfirmedSeat(null);
		announceSeatSelection(null);
	};

	const handleConfirm = (seat: EnrichedSeatListing) => {
		setConfirmedSeat(seat);
		announce(
			`Held ${seat.sectionName}, Row ${seat.row}, Seat ${seat.seatNumber} for ${formatCentsToDollars(seat.pricing.allInPriceCents)} all-in.`,
			'polite'
		);
	};

	return (
		<div className="mx-auto flex max-w-md flex-col gap-3 font-sans">
			<div className="flex flex-wrap gap-2">
				{DEMO_SEATS.map((seat) => {
					const isActive = selectedSeat?.id === seat.id;
					const buttonClass = isActive
						? 'border-blue-700 bg-blue-50 text-blue-900'
						: 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50';
					return (
						<button
							key={seat.id}
							type="button"
							onClick={() => handleChooseSeat(seat)}
							className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${buttonClass}`}
						>
							{seat.sectionName} · R{seat.row} S{seat.seatNumber}
						</button>
					);
				})}
			</div>

			{confirmedSeat ? (
				<p
					role="status"
					aria-atomic="true"
					className="m-0 rounded-md border border-green-700 bg-green-50 px-3 py-2 text-xs font-semibold text-green-900"
				>
					{`Confirmed: ${confirmedSeat.sectionName}, Row ${confirmedSeat.row}, Seat ${confirmedSeat.seatNumber} (${formatCentsToDollars(confirmedSeat.pricing.allInPriceCents)} all-in)`}
				</p>
			) : null}

			<SeatDetailsPanel
				selectedSeat={selectedSeat}
				onClearSelection={handleClear}
				onConfirmSeat={handleConfirm}
			/>

			<LiveRegion
				politeMessage={politeMessage}
				assertiveMessage={assertiveMessage}
			/>
		</div>
	);
}

const meta: Meta<typeof SeatDetailsPanel> = {
	title: 'Components/SeatDetailsPanel',
	component: SeatDetailsPanel,
	parameters: {
		layout: 'padded',
	},
	args: {
		selectedSeat: GREAT_ACCESSIBLE_AISLE_SEAT,
		onClearSelection: fn(),
		onConfirmSeat: fn(),
	},
};

export default meta;
type Story = StoryObj<typeof SeatDetailsPanel>;

const EXPECTED_PRICE_ROW_COUNT = 3;

export const DefaultInteractive: Story = {
	render: () => <InteractiveSeatDetailsWrapper />,
	play: async ({ canvas, step }) => {
		await step(
			'Verify initial seat details and itemized price breakdown',
			async () => {
				await expect(
					await canvas.findByRole('complementary', {
						name: 'Selected seat details',
					})
				).toBeInTheDocument();
				await expect(
					await canvas.findByRole('heading', {
						level: 2,
						name: GREAT_ACCESSIBLE_AISLE_SEAT.sectionName,
					})
				).toBeInTheDocument();
				await expect(
					await canvas.findByText('Wheelchair Accessible')
				).toBeInTheDocument();
				await expect(
					await canvas.findByText('Aisle Seat')
				).toBeInTheDocument();

				const priceList = await canvas.findByRole('list');
				await expect(priceList).not.toHaveAttribute('aria-label');
				const priceItems = await canvas.findAllByRole('listitem');
				await expect(priceItems).toHaveLength(EXPECTED_PRICE_ROW_COUNT);
			}
		);

		await step('Switch to another seat and confirm selection', async () => {
			const floorButton = await canvas.findByRole('button', {
				name: /Floor A \(Center\)/i,
			});
			await userEvent.click(floorButton);

			await expect(
				await canvas.findByRole('heading', {
					level: 2,
					name: ABOVE_MARKET_STANDARD_SEAT.sectionName,
				})
			).toBeInTheDocument();
			await expect(
				await canvas.findByText(/Above Median/i)
			).toBeInTheDocument();
			await expect(
				canvas.queryByText('Wheelchair Accessible')
			).toBeNull();

			const confirmButton = await canvas.findByRole('button', {
				name: /Select Seat/i,
			});
			await userEvent.click(confirmButton);

			await expect(
				await canvas.findByText(/Confirmed: Floor A \(Center\)/i)
			).toBeInTheDocument();
		});

		await step('Clear selection and restore initial seat', async () => {
			const clearButton = await canvas.findByRole('button', {
				name: 'Clear selection',
			});
			await userEvent.click(clearButton);

			await expect(
				await canvas.findByText(/No seat selected\./i)
			).toBeInTheDocument();
			await expect(
				canvas.queryByRole('button', { name: /Select Seat/i })
			).toBeNull();

			const initialSeatButton = await canvas.findByRole('button', {
				name: /Lower Bowl 104 \(West\)/i,
			});
			await userEvent.click(initialSeatButton);

			await expect(
				await canvas.findByRole('heading', {
					level: 2,
					name: GREAT_ACCESSIBLE_AISLE_SEAT.sectionName,
				})
			).toBeInTheDocument();
		});
	},
};

export const EmptyState: Story = {
	render: () => <InteractiveSeatDetailsWrapper initialSeat={null} />,
	play: async ({ canvas, step }) => {
		await step(
			'Verify empty-state landmark and absence of seat actions',
			async () => {
				await expect(
					await canvas.findByRole('complementary', {
						name: 'Selected seat details',
					})
				).toBeInTheDocument();
				await expect(
					await canvas.findByRole('heading', {
						level: 2,
						name: 'Seat Details',
					})
				).toBeInTheDocument();
				await expect(
					await canvas.findByText(/No seat selected\./i)
				).toBeInTheDocument();
				await expect(
					canvas.queryByRole('button', { name: /Select Seat/i })
				).toBeNull();
			}
		);

		await step(
			'Populate panel by choosing a demo seat, then clear back to empty',
			async () => {
				const demoButton = await canvas.findByRole('button', {
					name: /Lower Bowl 104 \(West\)/i,
				});
				await userEvent.click(demoButton);

				await expect(
					await canvas.findByRole('heading', {
						level: 3,
						name: 'All-In Price Breakdown',
					})
				).toBeInTheDocument();

				const clearButton = await canvas.findByRole('button', {
					name: 'Clear selection',
				});
				await userEvent.click(clearButton);

				await expect(
					await canvas.findByRole('heading', {
						level: 2,
						name: 'Seat Details',
					})
				).toBeInTheDocument();
				await expect(
					canvas.queryByRole('button', { name: 'Clear selection' })
				).toBeNull();
			}
		);
	},
};

export const AboveMarketStandard: Story = {
	args: {
		selectedSeat: {
			...ABOVE_MARKET_STANDARD_SEAT,
			isAccessible: false,
			isAisle: false,
		},
		onClearSelection: fn(),
		onConfirmSeat: fn(),
	},
	render: (args) => (
		<div className="mx-auto max-w-md font-sans">
			<SeatDetailsPanel {...args} />
		</div>
	),
	play: async ({ args, canvas, step }) => {
		await step(
			'Verify Above Median badge, Standard Seating fallback, and price list',
			async () => {
				await expect(
					await canvas.findByRole('heading', {
						level: 2,
						name: ABOVE_MARKET_STANDARD_SEAT.sectionName,
					})
				).toBeInTheDocument();
				await expect(
					await canvas.findByText(/Above Median/i)
				).toBeInTheDocument();
				await expect(
					await canvas.findByText('Standard Seating')
				).toBeInTheDocument();
				await expect(
					canvas.queryByText('Wheelchair Accessible')
				).toBeNull();
				await expect(canvas.queryByText('Aisle Seat')).toBeNull();

				const priceItems = await canvas.findAllByRole('listitem');
				await expect(priceItems).toHaveLength(EXPECTED_PRICE_ROW_COUNT);
			}
		);

		await step(
			'Invoke Select Seat and Clear selection callbacks',
			async () => {
				const confirmButton = await canvas.findByRole('button', {
					name: /Select Seat/i,
				});
				await userEvent.click(confirmButton);
				await expect(args.onConfirmSeat).toHaveBeenCalledTimes(1);
				await expect(args.onConfirmSeat).toHaveBeenCalledWith(
					args.selectedSeat
				);

				const clearButton = await canvas.findByRole('button', {
					name: 'Clear selection',
				});
				await userEvent.click(clearButton);
				await expect(args.onClearSelection).toHaveBeenCalledTimes(1);
			}
		);
	},
};

export const ReadOnlyWithoutConfirm: Story = {
	args: {
		selectedSeat: GREAT_ACCESSIBLE_AISLE_SEAT,
		onClearSelection: fn(),
		onConfirmSeat: undefined,
	},
	render: (args) => (
		<div className="mx-auto max-w-md font-sans">
			<SeatDetailsPanel {...args} />
		</div>
	),
	play: async ({ args, canvas, step }) => {
		await step(
			'Verify Select Seat button is omitted and Clear selection is rendered',
			async () => {
				await expect(
					await canvas.findByRole('heading', {
						level: 2,
						name: GREAT_ACCESSIBLE_AISLE_SEAT.sectionName,
					})
				).toBeInTheDocument();
				await expect(
					canvas.queryByRole('button', { name: /Select Seat/i })
				).toBeNull();
				await expect(
					await canvas.findByRole('button', {
						name: 'Clear selection',
					})
				).toBeInTheDocument();

				const priceItems = await canvas.findAllByRole('listitem');
				await expect(priceItems).toHaveLength(EXPECTED_PRICE_ROW_COUNT);
			}
		);

		await step(
			'Activate Clear selection via keyboard Space key',
			async () => {
				const clearButton = await canvas.findByRole('button', {
					name: 'Clear selection',
				});
				if (document.activeElement instanceof HTMLElement) {
					document.activeElement.blur();
				}
				await userEvent.tab();
				await expect(clearButton).toHaveFocus();
				await userEvent.keyboard(' ');
				await expect(args.onClearSelection).toHaveBeenCalledTimes(1);
			}
		);
	},
};
