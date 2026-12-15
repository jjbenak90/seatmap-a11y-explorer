import type { Meta, StoryObj } from '@storybook/react';
import { useLiveAnnouncement } from '../../hooks/useLiveAnnouncement';
import { createPriceBreakdown } from '../../lib/dealScore';
import type { EnrichedSeatListing } from '../../types/venue';
import { LiveRegion, type LiveRegionProps } from './LiveRegion';

const SAMPLE_SEAT_DEFAULTS = {
    seatNumber: 4,
    sightlineFactor: 0.88,
    basePriceDollars: 130,
    coordX: 281,
    coordY: 384,
    dealScore: 9.1,
    relativePriceRatio: 0.76,
} as const;

const FILTER_DEMO_COUNTS = {
    totalAvailable: 40,
    pluralMatch: 5,
    singularMatch: 1,
    zeroMatch: 0,
} as const;

const SAMPLE_SEAT: EnrichedSeatListing = {
    id: 'SEC-104-3-4',
    sectionId: 'SEC-104',
    sectionName: 'Lower Bowl 104 (West)',
    row: '3',
    seatNumber: SAMPLE_SEAT_DEFAULTS.seatNumber,
    isAvailable: true,
    isAccessible: false,
    isAisle: true,
    sightlineFactor: SAMPLE_SEAT_DEFAULTS.sightlineFactor,
    pricing: createPriceBreakdown(SAMPLE_SEAT_DEFAULTS.basePriceDollars),
    coordinates: {
        x: SAMPLE_SEAT_DEFAULTS.coordX,
        y: SAMPLE_SEAT_DEFAULTS.coordY,
    },
    dealScore: SAMPLE_SEAT_DEFAULTS.dealScore,
    dealTier: 'great',
    dealSummary: 'Deal Score 9.1/10 — 24% below section median (aisle seat).',
    relativePriceRatio: SAMPLE_SEAT_DEFAULTS.relativePriceRatio,
};

const BUTTON_CLASSES =
    'cursor-pointer rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600';

const ALERT_BUTTON_CLASSES =
    'cursor-pointer rounded-md border border-red-300 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-800 transition-colors hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600';

function ChannelInspector({
    politeMessage,
    assertiveMessage,
}: Pick<LiveRegionProps, 'politeMessage' | 'assertiveMessage'>) {
    const politeTextClass = politeMessage ? 'text-slate-900' : 'text-slate-500';
    const assertiveTextClass = assertiveMessage
        ? 'text-red-800'
        : 'text-slate-500';

    return (
        <div
            aria-hidden="true"
            className="mt-4 grid gap-3 rounded-lg border border-slate-300 bg-slate-50 p-4 font-sans text-sm text-slate-900"
        >
            <div>
                    <strong className="text-sky-700">
                        Polite channel (role=&quot;status&quot;, aria-live=&quot;polite&quot;):
                    </strong>
                    <div
                        className={`mt-1 min-h-6 rounded-md border border-slate-200 bg-white px-3 py-2 ${politeTextClass}`}
                    >
                        {politeMessage || '(empty)'}
                    </div>
            </div>

            <div>
                    <strong className="text-red-700">
                        Assertive channel (role=&quot;alert&quot;, aria-live=&quot;assertive&quot;):
                    </strong>
                    <div
                        className={`mt-1 min-h-6 rounded-md border border-slate-200 bg-white px-3 py-2 ${assertiveTextClass}`}
                    >
                        {assertiveMessage || '(empty)'}
                    </div>
            </div>
        </div>
    );
}

function InteractiveLiveRegionHarness() {
    const {
        politeMessage,
        assertiveMessage,
        announceSeatSelection,
        announceFilterResults,
        clearAnnouncements,
    } = useLiveAnnouncement();

    return (
                <div className="mx-auto max-w-3xl font-sans">
                    <p className="mt-0 mb-3 text-sm text-slate-700">
                        Trigger announcements below with a screen reader (e.g. Windows Narrator or
                        NVDA) active. The visual mirror is marked <code>aria-hidden=&quot;true&quot;</code>{' '}
                        so only the real <code>LiveRegion</code> is spoken. Click{' '}
                        <strong>Select Seat</strong> twice to test duplicate re-announcement.
                    </p>

                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                className={BUTTON_CLASSES}
                                onClick={() => announceSeatSelection(SAMPLE_SEAT)}
                            >
                                Select Seat (Polite)
                            </button>
                            <button
                                type="button"
                                className={BUTTON_CLASSES}
                                onClick={() => announceSeatSelection(null)}
                            >
                                Clear Selection (Polite)
                            </button>
                            <button
                                type="button"
                                className={BUTTON_CLASSES}
                                onClick={() =>
                                    announceFilterResults({
                                        matchingCount: FILTER_DEMO_COUNTS.pluralMatch,
                                        totalAvailableCount: FILTER_DEMO_COUNTS.totalAvailable,
                                        hasActiveFilters: true,
                                    })
                                }
                            >
                                5 Matching Seats (Polite)
                            </button>
                            <button
                                type="button"
                                className={BUTTON_CLASSES}
                                onClick={() =>
                                    announceFilterResults({
                                        matchingCount: FILTER_DEMO_COUNTS.singularMatch,
                                        totalAvailableCount: FILTER_DEMO_COUNTS.totalAvailable,
                                        hasActiveFilters: true,
                                    })
                                }
                            >
                                1 Matching Seat (Polite)
                            </button>
                            <button
                                type="button"
                                className={ALERT_BUTTON_CLASSES}
                                onClick={() =>
                                    announceFilterResults({
                                        matchingCount: FILTER_DEMO_COUNTS.zeroMatch,
                                        totalAvailableCount: FILTER_DEMO_COUNTS.totalAvailable,
                                        hasActiveFilters: true,
                                    })
                                }
                            >
                                0 Matching Seats (Assertive)
                            </button>
                            <button
                                type="button"
                                className={BUTTON_CLASSES}
                                onClick={clearAnnouncements}
                            >
                                Clear All
                            </button>
                        </div>

                        <ChannelInspector
                            politeMessage={politeMessage}
                            assertiveMessage={assertiveMessage}
                        />

                        <LiveRegion
                            politeMessage={politeMessage}
                            assertiveMessage={assertiveMessage}
                        />
                    </div>
                    );
}

                    const meta: Meta<typeof LiveRegion> = {
                        title: 'Components/LiveRegion',
                        component: LiveRegion,
                        parameters: {
                            layout: 'padded',
    },
                        args: {
                            politeMessage: '',
                        assertiveMessage: '',
    },
};

                        export default meta;
                        type Story = StoryObj<typeof LiveRegion>;

                            export const InteractiveAnnouncer: Story = {
                                render: () => <InteractiveLiveRegionHarness />,
};

                            export const PoliteStatus: Story = {
                                args: {
                                politeMessage: '5 matching available seats out of 40 total available.',
                            assertiveMessage: '',
    },
    render: (args) => (
                                <div className="mx-auto max-w-3xl">
                                    <ChannelInspector
                                        politeMessage={args.politeMessage}
                                        assertiveMessage={args.assertiveMessage}
                                    />
                                    <LiveRegion {...args} />
                                </div>
                                ),
};

                                export const AssertiveAlert: Story = {
                                    args: {
                                    politeMessage: '',
                                assertiveMessage:
                                'No available seats match the current filters. Adjust filters or reset to view all seats.',
    },
    render: (args) => (
                                    <div className="mx-auto max-w-3xl">
                                        <ChannelInspector
                                            politeMessage={args.politeMessage}
                                            assertiveMessage={args.assertiveMessage}
                                        />
                                        <LiveRegion {...args} />
                                    </div>
                                    ),
};
