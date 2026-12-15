import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createPriceBreakdown } from '../../lib/dealScore';
import type { DealTier, EnrichedSeatListing } from '../../types/venue';
import {
    SeatDetailsPanel,
    type SeatDetailsPanelProps,
} from './SeatDetailsPanel';

const SEAT_DEFAULTS = {
    seatNumber: 4,
    sightlineFactor: 0.924,
    expectedSightlinePercent: 92,
    basePriceDollars: 199.99,
    coordX: 280,
    coordY: 380,
    dealScore: 9.0,
    relativePriceRatio: 0.78,
} as const;

const THOUSANDS_PRICE_BASE_DOLLARS = 1000;
const ROUND_UP_SIGHTLINE = {
    factor: 0.876,
    expectedPercent: 88,
} as const;

const DEAL_TIER_CASES: ReadonlyArray<{
    tier: DealTier;
    score: number;
    expectedText: string;
    expectedBgClass: string;
}> = [
        {
            tier: 'great',
            score: 9.0,
            expectedText: 'Great Deal · 9.0/10',
            expectedBgClass: 'bg-green-100',
        },
        {
            tier: 'good',
            score: 7.5,
            expectedText: 'Good Deal · 7.5/10',
            expectedBgClass: 'bg-teal-100',
        },
        {
            tier: 'fair',
            score: 6.0,
            expectedText: 'Fair Price · 6.0/10',
            expectedBgClass: 'bg-amber-100',
        },
        {
            tier: 'above-market',
            score: 4.2,
            expectedText: 'Above Median · 4.2/10',
            expectedBgClass: 'bg-orange-100',
        },
    ];

function makeSeat(
    overrides: Partial<EnrichedSeatListing> = {}
): EnrichedSeatListing {
    return {
        id: overrides.id ?? 'SEC-104-3-4',
        sectionId: overrides.sectionId ?? 'SEC-104',
        sectionName: overrides.sectionName ?? 'Lower Bowl 104 (West)',
        row: overrides.row ?? '3',
        seatNumber: overrides.seatNumber ?? SEAT_DEFAULTS.seatNumber,
        isAvailable: overrides.isAvailable ?? true,
        isAccessible: overrides.isAccessible ?? false,
        isAisle: overrides.isAisle ?? false,
        sightlineFactor:
            overrides.sightlineFactor ?? SEAT_DEFAULTS.sightlineFactor,
        pricing:
            overrides.pricing ??
            createPriceBreakdown(SEAT_DEFAULTS.basePriceDollars),
        coordinates: overrides.coordinates ?? {
            x: SEAT_DEFAULTS.coordX,
            y: SEAT_DEFAULTS.coordY,
        },
        dealScore: overrides.dealScore ?? SEAT_DEFAULTS.dealScore,
        dealTier: overrides.dealTier ?? 'great',
        dealSummary:
            overrides.dealSummary ??
            'Deal Score 9.0/10 — 22% below section median (prime sightline).',
        relativePriceRatio:
            overrides.relativePriceRatio ?? SEAT_DEFAULTS.relativePriceRatio,
    };
}

function renderPanel(overrides: Partial<SeatDetailsPanelProps> = {}) {
    const onClearSelection = overrides.onClearSelection ?? vi.fn();
    const props: SeatDetailsPanelProps = {
        selectedSeat: null,
        onClearSelection,
        ...overrides,
    };

    const view = render(<SeatDetailsPanel {...props} />);
    return { ...view, onClearSelection };
}

describe('SeatDetailsPanel', () => {
    it('renders an accessible empty-state landmark when no seat is selected', async () => {
        renderPanel({ selectedSeat: null, onConfirmSeat: vi.fn() });

        const landmark = await screen.findByRole('complementary', {
            name: 'Selected seat details',
        });
        expect(landmark).toBeInTheDocument();
        expect(
            await screen.findByRole('heading', { level: 2, name: 'Seat Details' })
        ).toBeInTheDocument();
        expect(
            await screen.findByText(/No seat selected\./i)
        ).toBeInTheDocument();
        expect(screen.queryByRole('button')).toBeNull();
        expect(
            screen.queryByRole('heading', { name: 'All-In Price Breakdown' })
        ).toBeNull();
    });

    it('displays section heading, row/seat location, deal summary, and rounded sightline percentage', async () => {
        const seat = makeSeat();
        const { rerender, onClearSelection } = renderPanel({
            selectedSeat: seat,
        });

        expect(
            await screen.findByRole('complementary', {
                name: 'Selected seat details',
            })
        ).toBeInTheDocument();
        expect(
            await screen.findByRole('heading', {
                level: 2,
                name: 'Lower Bowl 104 (West)',
            })
        ).toBeInTheDocument();
        expect(await screen.findByText('Row 3, Seat 4')).toBeInTheDocument();
        expect(await screen.findByText(seat.dealSummary)).toBeInTheDocument();
        expect(
            await screen.findByText(`${SEAT_DEFAULTS.expectedSightlinePercent}%`)
        ).toBeInTheDocument();

        rerender(
            <SeatDetailsPanel
                selectedSeat={makeSeat({
                    sightlineFactor: ROUND_UP_SIGHTLINE.factor,
                })}
                onClearSelection={onClearSelection}
            />
        );
        expect(
            await screen.findByText(`${ROUND_UP_SIGHTLINE.expectedPercent}%`)
        ).toBeInTheDocument();
    });

    it.each(DEAL_TIER_CASES)(
        'renders the $tier deal tier badge with formatted score and styling',
        async ({ tier, score, expectedText, expectedBgClass }) => {
            renderPanel({
                selectedSeat: makeSeat({ dealTier: tier, dealScore: score }),
            });

            const badge = await screen.findByText(expectedText);
            expect(badge).toBeInTheDocument();
            expect(badge).toHaveClass(expectedBgClass);
        }
    );

    it('renders accurate seating feature badges for all accessible and aisle combinations', async () => {
        const { rerender, onClearSelection } = renderPanel({
            selectedSeat: makeSeat({ isAccessible: false, isAisle: false }),
        });

        // Standard only
        expect(await screen.findByText('Standard Seating')).toBeInTheDocument();
        expect(screen.queryByText('Wheelchair Accessible')).toBeNull();
        expect(screen.queryByText('Aisle Seat')).toBeNull();

        // Accessible only
        rerender(
            <SeatDetailsPanel
                selectedSeat={makeSeat({ isAccessible: true, isAisle: false })}
                onClearSelection={onClearSelection}
            />
        );
        expect(
            await screen.findByText('Wheelchair Accessible')
        ).toBeInTheDocument();
        expect(screen.queryByText('Aisle Seat')).toBeNull();
        expect(screen.queryByText('Standard Seating')).toBeNull();

        // Aisle only
        rerender(
            <SeatDetailsPanel
                selectedSeat={makeSeat({ isAccessible: false, isAisle: true })}
                onClearSelection={onClearSelection}
            />
        );
        expect(await screen.findByText('Aisle Seat')).toBeInTheDocument();
        expect(screen.queryByText('Wheelchair Accessible')).toBeNull();
        expect(screen.queryByText('Standard Seating')).toBeNull();

        // Both accessible and aisle
        rerender(
            <SeatDetailsPanel
                selectedSeat={makeSeat({ isAccessible: true, isAisle: true })}
                onClearSelection={onClearSelection}
            />
        );
        expect(
            await screen.findByText('Wheelchair Accessible')
        ).toBeInTheDocument();
        expect(await screen.findByText('Aisle Seat')).toBeInTheDocument();
        expect(screen.queryByText('Standard Seating')).toBeNull();
    });

    it('displays itemized base price, fees & charges, and all-in total for fractional and whole-dollar prices', async () => {
        const { rerender, onClearSelection } = renderPanel({
            selectedSeat: makeSeat({
                pricing: createPriceBreakdown(SEAT_DEFAULTS.basePriceDollars),
            }),
        });

        expect(
            await screen.findByRole('heading', {
                level: 3,
                name: 'All-In Price Breakdown',
            })
        ).toBeInTheDocument();

        const priceList = await screen.findByRole('list', {
            name: 'All-in price breakdown',
        });
        expect(priceList).toBeInTheDocument();

        const items = await screen.findAllByRole('listitem');
        expect(items.map((item) => item.querySelector('.sr-only')?.textContent)).toEqual([
            'Base ticket price: $199.99',
            'Fees & charges: $41',
            'Total all-in price: $240.99',
        ]);

        // Whole-dollar thousands formatting
        rerender(
            <SeatDetailsPanel
                selectedSeat={makeSeat({
                    pricing: createPriceBreakdown(THOUSANDS_PRICE_BASE_DOLLARS),
                })}
                onClearSelection={onClearSelection}
            />
        );
        const updatedItems = await screen.findAllByRole('listitem');
        expect(
            updatedItems.map((item) => item.querySelector('.sr-only')?.textContent)
        ).toEqual([
            'Base ticket price: $1,000',
            'Fees & charges: $185',
            'Total all-in price: $1,185',
        ]);
    });

    it('invokes onConfirmSeat and onClearSelection on click, and omits confirm button when onConfirmSeat is undefined', async () => {
        const user = userEvent.setup();
        const seat = makeSeat();
        const onConfirmSeat = vi.fn();
        const { rerender, onClearSelection } = renderPanel({
            selectedSeat: seat,
            onConfirmSeat,
        });

        const confirmBtn = await screen.findByRole('button', {
            name: 'Select Seat ($240.99)',
        });
        const clearBtn = await screen.findByRole('button', {
            name: 'Clear selection',
        });

        await user.click(confirmBtn);
        expect(onConfirmSeat).toHaveBeenCalledTimes(1);
        expect(onConfirmSeat).toHaveBeenCalledWith(seat);

        await user.click(clearBtn);
        expect(onClearSelection).toHaveBeenCalledTimes(1);

        // Without onConfirmSeat, only Clear selection renders
        rerender(
            <SeatDetailsPanel
                selectedSeat={seat}
                onClearSelection={onClearSelection}
            />
        );
        expect(screen.queryByRole('button', { name: /Select Seat/i })).toBeNull();
        expect(
            await screen.findByRole('button', { name: 'Clear selection' })
        ).toBeInTheDocument();
    });

    it('supports keyboard Tab order, Enter, and Space activation on action buttons', async () => {
        const user = userEvent.setup();
        const seat = makeSeat();
        const onConfirmSeat = vi.fn();
        const { onClearSelection } = renderPanel({
            selectedSeat: seat,
            onConfirmSeat,
        });

        const confirmBtn = await screen.findByRole('button', {
            name: 'Select Seat ($240.99)',
        });
        const clearBtn = await screen.findByRole('button', {
            name: 'Clear selection',
        });

        await user.tab();
        expect(document.activeElement).toBe(confirmBtn);
        await user.keyboard('{Enter}');
        expect(onConfirmSeat).toHaveBeenCalledTimes(1);
        expect(onConfirmSeat).toHaveBeenCalledWith(seat);

        await user.tab();
        expect(document.activeElement).toBe(clearBtn);
        await user.keyboard(' ');
        expect(onClearSelection).toHaveBeenCalledTimes(1);
    });

    it('transitions cleanly between empty state, different selected seats, and back to empty', async () => {
        const seatA = makeSeat({
            id: 'SEC-FLR-A-A-1',
            sectionName: 'Floor A (Center)',
            row: 'A',
            seatNumber: 1,
        });
        const seatB = makeSeat({
            id: 'SEC-208-C-2',
            sectionName: 'Upper Center 208',
            row: 'C',
            seatNumber: 2,
        });

        const { rerender, onClearSelection } = renderPanel({
            selectedSeat: null,
        });
        expect(
            await screen.findByRole('heading', { level: 2, name: 'Seat Details' })
        ).toBeInTheDocument();

        rerender(
            <SeatDetailsPanel
                selectedSeat={seatA}
                onClearSelection={onClearSelection}
            />
        );
        expect(
            await screen.findByRole('heading', {
                level: 2,
                name: 'Floor A (Center)',
            })
        ).toBeInTheDocument();
        expect(await screen.findByText('Row A, Seat 1')).toBeInTheDocument();

        rerender(
            <SeatDetailsPanel
                selectedSeat={seatB}
                onClearSelection={onClearSelection}
            />
        );
        expect(
            await screen.findByRole('heading', {
                level: 2,
                name: 'Upper Center 208',
            })
        ).toBeInTheDocument();
        expect(await screen.findByText('Row C, Seat 2')).toBeInTheDocument();

        rerender(
            <SeatDetailsPanel
                selectedSeat={null}
                onClearSelection={onClearSelection}
            />
        );
        expect(
            await screen.findByRole('heading', { level: 2, name: 'Seat Details' })
        ).toBeInTheDocument();
        expect(screen.queryByRole('button')).toBeNull();
    });
});
