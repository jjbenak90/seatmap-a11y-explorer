import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildSeatAriaLabel, SeatMap } from './SeatMap';
import { createPriceBreakdown } from '../../lib/dealScore';
import {
    DEFAULT_FILTER_STATE,
    type EnrichedSeatListing,
    type FilterState,
    type VenueSection,
} from '../../types/venue';

function makeSeat(
    overrides: Partial<EnrichedSeatListing> & {
        id: string;
        x: number;
        y: number;
    }
): EnrichedSeatListing {
    const { x, y, ...rest } = overrides;
    return {
        id: rest.id,
        sectionId: rest.sectionId ?? 'SEC-FLR-A',
        sectionName: rest.sectionName ?? 'Floor A (Center)',
        row: rest.row ?? 'A',
        seatNumber: rest.seatNumber ?? 1,
        isAvailable: rest.isAvailable ?? true,
        isAccessible: rest.isAccessible ?? false,
        isAisle: rest.isAisle ?? false,
        sightlineFactor: rest.sightlineFactor ?? 0.9,
        pricing: rest.pricing ?? createPriceBreakdown(200),
        coordinates: { x, y },
        dealScore: rest.dealScore ?? 8.0,
        dealTier: rest.dealTier ?? 'good',
        dealSummary: rest.dealSummary ?? 'Deal Score 8.0/10 — solid value.',
        relativePriceRatio: rest.relativePriceRatio ?? 0.9,
    };
}

describe('SeatMap', () => {
    const sections: VenueSection[] = [
        {
            id: 'SEC-FLR-A',
            name: 'Floor A (Center)',
            tier: 'floor',
            svgPolygon: '80,90 300,90 300,200 80,200',
            labelPosition: { x: 190, y: 84 },
            rows: ['1', '2'],
        },
    ];

    const seats: EnrichedSeatListing[] = [
        makeSeat({
            id: 's-1-1',
            x: 100,
            y: 120,
            row: '1',
            seatNumber: 1,
            dealTier: 'great',
            dealScore: 9.2,
            isAisle: true,
            pricing: createPriceBreakdown(150),
        }),
        makeSeat({
            id: 's-1-2',
            x: 150,
            y: 120,
            row: '1',
            seatNumber: 2,
            dealTier: 'fair',
            dealScore: 6.4,
            isAccessible: true,
            pricing: createPriceBreakdown(200),
        }),
        makeSeat({
            id: 's-1-3',
            x: 200,
            y: 120,
            row: '1',
            seatNumber: 3,
            dealTier: 'above-market',
            dealScore: 4.1,
            isAvailable: false,
            pricing: createPriceBreakdown(300),
        }),
        makeSeat({
            id: 's-2-1',
            x: 100,
            y: 165,
            row: '2',
            seatNumber: 1,
            dealTier: 'good',
            dealScore: 7.8,
            pricing: createPriceBreakdown(180),
        }),
    ];

    it('renders the accessible seat-map group, stage reference, section layer, and seat nodes', async () => {
        render(
            <SeatMap
                sections={sections}
                seats={seats}
                filters={DEFAULT_FILTER_STATE}
                selectedSeatId={null}
                onSelectSeat={vi.fn()}
            />
        );

        const svg = await screen.findByRole('application', {
            name: /Interactive arena seating map/i,
        });
        expect(svg).toHaveAttribute('aria-roledescription', 'seat map');
        expect(svg).toHaveAttribute('viewBox', '0 0 960 640');
        expect(await screen.findByText('STAGE')).toBeInTheDocument();
        expect(await screen.findByTestId('section-layer-SEC-FLR-A')).toBeInTheDocument();
        expect(await screen.findByText('Floor A (Center)')).toBeInTheDocument();

        for (const seat of seats) {
            expect(
                await screen.findByRole('button', {
                    name: new RegExp(`Row ${seat.row}, Seat ${seat.seatNumber}`, 'i'),
                })
            ).toBeInTheDocument();
        }
    });

    it('maintains a single roving tabIndex="0" on the active reachable seat and tabIndex="-1" on others', async () => {
        render(
            <SeatMap
                sections={sections}
                seats={seats}
                filters={DEFAULT_FILTER_STATE}
                selectedSeatId={null}
                onSelectSeat={vi.fn()}
            />
        );

        expect(
            await screen.findByRole('button', { name: /Row 1, Seat 1/i })
        ).toHaveAttribute('tabindex', '0');
        expect(
            await screen.findByRole('button', { name: /Row 1, Seat 2/i })
        ).toHaveAttribute('tabindex', '-1');
        expect(
            await screen.findByRole('button', { name: /Row 1, Seat 3/i })
        ).toHaveAttribute('tabindex', '-1');
        expect(
            await screen.findByRole('button', { name: /Row 2, Seat 1/i })
        ).toHaveAttribute('tabindex', '-1');
    });

    it('moves roving tabIndex and DOM focus across seats using ArrowRight, ArrowDown, End, and Home keys', async () => {
        const user = userEvent.setup();
        const onFocusSeatChange = vi.fn();
        render(
            <SeatMap
                sections={sections}
                seats={seats}
                filters={DEFAULT_FILTER_STATE}
                selectedSeatId={null}
                onSelectSeat={vi.fn()}
                onFocusSeatChange={onFocusSeatChange}
            />
        );

        const firstSeat = await screen.findByRole('button', { name: /Row 1, Seat 1/i });
        const secondSeat = await screen.findByRole('button', { name: /Row 1, Seat 2/i });
        const fourthSeat = await screen.findByRole('button', { name: /Row 2, Seat 1/i });

        expect(screen.queryByTestId('seat-focus-ring')).toBeNull();

        await user.tab();
        expect(document.activeElement).toBe(firstSeat);
        expect(await screen.findByTestId('seat-focus-ring')).toBeInTheDocument();
        expect(firstSeat.querySelector('[data-testid="seat-focus-ring"]')).not.toBeNull();
        expect(onFocusSeatChange).toHaveBeenLastCalledWith(
            expect.objectContaining({ id: 's-1-1' })
        );

        await user.keyboard('{ArrowRight}');
        expect(secondSeat).toHaveAttribute('tabindex', '0');
        expect(firstSeat).toHaveAttribute('tabindex', '-1');
        expect(document.activeElement).toBe(secondSeat);
        expect(secondSeat.querySelector('[data-testid="seat-focus-ring"]')).not.toBeNull();
        expect(onFocusSeatChange).toHaveBeenLastCalledWith(
            expect.objectContaining({ id: 's-1-2' })
        );

        await user.keyboard('{ArrowDown}');
        expect(fourthSeat).toHaveAttribute('tabindex', '0');
        expect(secondSeat).toHaveAttribute('tabindex', '-1');
        expect(document.activeElement).toBe(fourthSeat);

        await user.keyboard('{Home}');
        expect(firstSeat).toHaveAttribute('tabindex', '0');
        expect(document.activeElement).toBe(firstSeat);

        await user.keyboard('{End}');
        expect(fourthSeat).toHaveAttribute('tabindex', '0');
        expect(document.activeElement).toBe(fourthSeat);

        // Wrapping at end/start of the seat map
        await user.keyboard('{ArrowRight}');
        expect(firstSeat).toHaveAttribute('tabindex', '0');
        expect(document.activeElement).toBe(firstSeat);

        await user.keyboard('{ArrowLeft}');
        expect(fourthSeat).toHaveAttribute('tabindex', '0');
        expect(document.activeElement).toBe(fourthSeat);

        await user.tab();
        expect(screen.queryByTestId('seat-focus-ring')).toBeNull();
    });

    it('builds accurate aria-labels reflecting section, row, seat, status, selection, price, deal, and features', async () => {
        const selectedLabel = buildSeatAriaLabel(seats[0], 'available', true);
        expect(selectedLabel).toBe(
            'Floor A (Center), Row 1, Seat 1, Available, Selected, $182 all-in, Great deal (9.2 out of 10), Aisle seat.'
        );

        render(
            <SeatMap
                sections={sections}
                seats={seats}
                filters={DEFAULT_FILTER_STATE}
                selectedSeatId="s-1-2"
                onSelectSeat={vi.fn()}
            />
        );

        const secondSeat = await screen.findByRole('button', { name: /Row 1, Seat 2/i });
        const soldSeat = await screen.findByRole('button', { name: /Row 1, Seat 3/i });

        expect(secondSeat).toHaveAttribute(
            'aria-label',
            expect.stringContaining('Wheelchair accessible')
        );
        expect(secondSeat).toHaveAttribute('aria-pressed', 'true');
        expect(soldSeat).toHaveAttribute('aria-disabled', 'true');
        expect(soldSeat).toHaveAttribute(
            'aria-label',
            expect.stringContaining('Sold')
        );
    });

    it('supports seat selection via click, Enter, and Space for available seats while blocking unavailable seats', async () => {
        const user = userEvent.setup();
        const onSelectSeat = vi.fn();
        render(
            <SeatMap
                sections={sections}
                seats={seats}
                filters={DEFAULT_FILTER_STATE}
                selectedSeatId={null}
                onSelectSeat={onSelectSeat}
            />
        );

        const secondSeat = await screen.findByRole('button', { name: /Row 1, Seat 2/i });
        const fourthSeat = await screen.findByRole('button', { name: /Row 2, Seat 1/i });
        const soldSeat = await screen.findByRole('button', { name: /Row 1, Seat 3/i });

        await user.click(secondSeat);
        expect(onSelectSeat).toHaveBeenCalledTimes(1);
        expect(onSelectSeat).toHaveBeenCalledWith(seats[1]);

        fourthSeat.focus();
        await user.keyboard('{Enter}');
        expect(onSelectSeat).toHaveBeenCalledTimes(2);
        expect(onSelectSeat).toHaveBeenCalledWith(seats[3]);

        secondSeat.focus();
        await user.keyboard(' ');
        expect(onSelectSeat).toHaveBeenCalledTimes(3);
        expect(onSelectSeat).toHaveBeenCalledWith(seats[1]);

        await user.click(soldSeat);
        expect(soldSeat.querySelector('[data-testid="seat-focus-ring"]')).toBeNull();
        expect(document.activeElement).not.toBe(soldSeat);

        soldSeat.focus();
        expect(soldSeat.querySelector('[data-testid="seat-focus-ring"]')).toBeNull();
        await user.keyboard('{Enter}');
        await user.keyboard(' ');
        expect(onSelectSeat).toHaveBeenCalledTimes(3);
    });

    it('renders non-color visual cues for accessible seats, selected seats, sold seats, great deals, and filtered seats', async () => {
        const filteredOutFilter: FilterState = {
            ...DEFAULT_FILTER_STATE,
            maxAllInDollars: 220,
        };

        const { container } = render(
            <SeatMap
                sections={sections}
                seats={seats}
                filters={filteredOutFilter}
                selectedSeatId="s-1-1"
                onSelectSeat={vi.fn()}
            />
        );

        // Accessible seat (s-1-2) renders a <rect> shape instead of <circle>
        const accessibleGroup = await screen.findByRole('button', {
            name: /Row 1, Seat 2/i,
        });
        expect(accessibleGroup.querySelector('rect')).not.toBeNull();
        expect(accessibleGroup.querySelector('circle')).toBeNull();
        expect(accessibleGroup).toHaveAttribute('data-seat-status', 'filtered-out');

        // Standard available seat (s-2-1) renders a <circle> shape
        const standardGroup = await screen.findByRole('button', {
            name: /Row 2, Seat 1/i,
        });
        expect(standardGroup.querySelector('circle')).not.toBeNull();
        expect(standardGroup.querySelector('rect')).toBeNull();
        expect(standardGroup).toHaveAttribute('data-seat-status', 'available');

        // Selected seat (s-1-1) displays checkmark glyph and aria-pressed="true"
        const selectedGroup = await screen.findByRole('button', {
            name: /Row 1, Seat 1/i,
        });
        expect(selectedGroup).toHaveAttribute('aria-pressed', 'true');
        expect(selectedGroup.textContent).toContain('✓');

        // Sold seat (s-1-3) displays multiplication/X glyph and aria-disabled="true"
        const soldGroup = await screen.findByRole('button', {
            name: /Row 1, Seat 3/i,
        });
        expect(soldGroup).toHaveAttribute('aria-disabled', 'true');
        expect(soldGroup.textContent).toContain('×');

        // Ensure SVG renders without broken structural elements
        expect(
            container.querySelectorAll('svg [aria-hidden="true"]').length
        ).toBeGreaterThan(0);
    });
});
