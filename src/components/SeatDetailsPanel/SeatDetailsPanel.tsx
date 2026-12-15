import { formatCentsToDollars } from '../../lib/dealScore';
import type { DealTier, EnrichedSeatListing } from '../../types/venue';

export interface SeatDetailsPanelProps {
    /** Currently selected seat listing, or null when no seat is selected */
    selectedSeat: EnrichedSeatListing | null;
    /** Clears the active seat selection */
    onClearSelection: () => void;
    /** Optional primary action handler (e.g. hold or confirm seat) */
    onConfirmSeat?: (seat: EnrichedSeatListing) => void;
}

const PERCENT_SCALE = 100;
const DEAL_SCORE_DECIMAL_PLACES = 1;
const MAX_DEAL_SCORE = 10;

const DEAL_BADGE_CONFIG: Record<
    DealTier,
    { label: string; badgeClassName: string }
> = {
    great: {
        label: 'Great Deal',
        badgeClassName: 'border-green-700 bg-green-100 text-green-900',
    },
    good: {
        label: 'Good Deal',
        badgeClassName: 'border-teal-700 bg-teal-100 text-teal-900',
    },
    fair: {
        label: 'Fair Price',
        badgeClassName: 'border-amber-700 bg-amber-100 text-amber-900',
    },
    'above-market': {
        label: 'Above Median',
        badgeClassName: 'border-orange-700 bg-orange-100 text-orange-900',
    },
};

export function SeatDetailsPanel({
    selectedSeat,
    onClearSelection,
    onConfirmSeat,
}: SeatDetailsPanelProps) {
    if (!selectedSeat) {
        return (
            <aside
                aria-label="Selected seat details"
                data-testid="seat-details-panel"
                className="rounded-lg border border-slate-300 bg-white p-5 text-slate-700"
            >
                <h2 className="m-0 mb-2 text-base font-bold text-slate-900">
                    Seat Details
                </h2>
                <p
                    data-testid="seat-details-empty"
                    className="m-0 text-sm leading-relaxed"
                >
                    No seat selected. Select an available seat on the map using your
                    mouse or keyboard (<strong>Enter</strong> or <strong>Space</strong>)
                    to inspect its all-in price breakdown and deal score.
                </p>
            </aside>
        );
    }

    const badge = DEAL_BADGE_CONFIG[selectedSeat.dealTier];
    const sightlinePercent = Math.round(
        selectedSeat.sightlineFactor * PERCENT_SCALE
    );
    const { basePriceCents, feesCents, allInPriceCents } = selectedSeat.pricing;

    return (
        <aside
            aria-label="Selected seat details"
            data-testid="seat-details-panel"
            className="flex flex-col gap-4 rounded-lg border border-slate-300 bg-white p-5 text-slate-900"
        >
            {/* Header & Deal Tier Badge */}
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <h2
                        data-testid="seat-details-heading"
                        className="m-0 text-lg font-bold"
                    >
                        {selectedSeat.sectionName}
                    </h2>
                    <p
                        data-testid="seat-details-location"
                        className="mt-0.5 mb-0 text-sm font-semibold text-slate-700"
                    >
                        Row {selectedSeat.row}, Seat {selectedSeat.seatNumber}
                    </p>
                </div>

                <span
                    data-testid="seat-details-deal-badge"
                    className={`inline-block rounded-full border px-2.5 py-1 text-xs font-bold ${badge.badgeClassName}`}
                >
                    {badge.label} ·{' '}
                    {selectedSeat.dealScore.toFixed(DEAL_SCORE_DECIMAL_PLACES)}/
                    {MAX_DEAL_SCORE}
                </span>
            </div>

            {/* Deal Summary & Sightline */}
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
                <p data-testid="seat-details-summary" className="m-0 mb-1.5">
                    {selectedSeat.dealSummary}
                </p>
                <p
                    data-testid="seat-details-sightline"
                    className="m-0 text-slate-700"
                >
                    <strong>Sightline quality:</strong> {sightlinePercent}%
                </p>
            </div>

            {/* Accessibility & Seating Features */}
            <div className="flex flex-wrap gap-2">
                {selectedSeat.isAccessible ? (
                    <span
                        data-testid="seat-feature-accessible"
                        className="rounded-md border border-blue-700 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-900"
                    >
                        Wheelchair Accessible
                    </span>
                ) : null}

                {selectedSeat.isAisle ? (
                    <span
                        data-testid="seat-feature-aisle"
                        className="rounded-md border border-slate-500 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-900"
                    >
                        Aisle Seat
                    </span>
                ) : null}

                {!selectedSeat.isAccessible && !selectedSeat.isAisle ? (
                    <span
                        data-testid="seat-feature-standard"
                        className="rounded-md border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs text-slate-600"
                    >
                        Standard Seating
                    </span>
                ) : null}
            </div>

            {/* Itemized All-In Price Breakdown */}
            <div>
                <h3 className="m-0 mb-2 text-sm font-bold">
                    All-In Price Breakdown
                </h3>
                    <ul
                    aria-label="All-in price breakdown"
                    data-testid="seat-price-breakdown"
                    className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm"
                >
                    <li className="relative flex items-center justify-between gap-4">
                        <span className="sr-only">
                            {`Base ticket price: ${formatCentsToDollars(basePriceCents)}`}
                        </span>
                        <span aria-hidden="true" className="text-slate-700">
                            Base ticket price
                        </span>
                        <span
                            aria-hidden="true"
                            data-testid="price-base"
                            className="font-medium"
                        >
                            {formatCentsToDollars(basePriceCents)}
                        </span>
                    </li>

                    <li className="relative flex items-center justify-between gap-4">
                        <span className="sr-only">
                            {`Fees & charges: ${formatCentsToDollars(feesCents)}`}
                        </span>
                        <span aria-hidden="true" className="text-slate-700">
                            Fees &amp; charges
                        </span>
                        <span
                            aria-hidden="true"
                            data-testid="price-fees"
                            className="font-medium"
                        >
                            {formatCentsToDollars(feesCents)}
                        </span>
                    </li>

                <li className="relative flex items-center justify-between gap-4 border-t border-slate-300 pt-2 text-base font-bold">
                    <span className="sr-only">
                        {`Total all-in price: ${formatCentsToDollars(allInPriceCents)}`}
                    </span>
                    <span aria-hidden="true">Total all-in price</span>
                    <span aria-hidden="true" data-testid="price-all-in">
                        {formatCentsToDollars(allInPriceCents)}
                    </span>
                </li>
            </ul>
        </div>

            {/* Actions */ }
    <div className="mt-1 flex flex-wrap gap-2.5">
        {onConfirmSeat ? (
            <button
                type="button"
                data-testid="seat-confirm-button"
                onClick={() => onConfirmSeat(selectedSeat)}
                className="flex-1 basis-[140px] cursor-pointer rounded-md border border-blue-800 bg-blue-700 px-3.5 py-2 text-sm font-bold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
                Select Seat ({formatCentsToDollars(allInPriceCents)})
            </button>
        ) : null}

        <button
            type="button"
            data-testid="seat-clear-button"
            onClick={onClearSelection}
            className="flex-1 basis-[120px] cursor-pointer rounded-md border border-slate-400 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
            Clear selection
        </button>
    </div>
        </aside >
    );
}
