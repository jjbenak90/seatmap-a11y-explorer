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

function ChannelInspector({
    politeMessage,
    assertiveMessage,
}: Pick<LiveRegionProps, 'politeMessage' | 'assertiveMessage'>) {
    return (
        <div
            aria-hidden="true"
            style={{
                display: 'grid',
                gap: '0.75rem',
                marginTop: '1rem',
                padding: '1rem',
                backgroundColor: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                fontFamily: 'system-ui, sans-serif',
                fontSize: '0.875rem',
                color: '#0f172a',
            }}
        >
            <div>
                <strong style={{ color: '#0369a1' }}>
                    Polite channel (role=&quot;status&quot;, aria-live=&quot;polite&quot;):
                </strong>
                <div
                    style={{
                        marginTop: '0.25rem',
                        padding: '0.5rem 0.75rem',
                        backgroundColor: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        minHeight: '1.5rem',
                        color: politeMessage ? '#0f172a' : '#64748b',
                    }}
                >
                    {politeMessage || '(empty)'}
                </div>
            </div>

            <div>
                <strong style={{ color: '#b91c1c' }}>
                    Assertive channel (role=&quot;alert&quot;, aria-live=&quot;assertive&quot;):
                </strong>
                <div
                    style={{
                        marginTop: '0.25rem',
                        padding: '0.5rem 0.75rem',
                        backgroundColor: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        minHeight: '1.5rem',
                        color: assertiveMessage ? '#991b1b' : '#64748b',
                    }}
                >
                    {assertiveMessage || '(empty)'}
                </div>
            </div>
        </div>
    );
}

const BUTTON_STYLE = {
    padding: '0.5rem 0.85rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '0.875rem',
    fontWeight: 500,
    cursor: 'pointer',
} as const;

function InteractiveLiveRegionHarness() {
    const {
        politeMessage,
        assertiveMessage,
        announceSeatSelection,
        announceFilterResults,
        clearAnnouncements,
    } = useLiveAnnouncement();

    return (
        <div
            style={{
                maxWidth: '720px',
                margin: '0 auto',
                fontFamily: 'system-ui, sans-serif',
            }}
        >
            <p style={{ marginTop: 0, color: '#334155', fontSize: '0.875rem' }}>
                Trigger announcements below with a screen reader (e.g. Windows Narrator or
                NVDA) active. The visual mirror is marked <code>aria-hidden=&quot;true&quot;</code>{' '}
                so only the real <code>LiveRegion</code> is spoken. Click{' '}
                <strong>Select Seat</strong> twice to test duplicate re-announcement.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                <button
                    type="button"
                    style={BUTTON_STYLE}
                    onClick={() => announceSeatSelection(SAMPLE_SEAT)}
                >
                    Select Seat (Polite)
                </button>
                <button
                    type="button"
                    style={BUTTON_STYLE}
                    onClick={() => announceSeatSelection(null)}
                >
                    Clear Selection (Polite)
                </button>
                <button
                    type="button"
                    style={BUTTON_STYLE}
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
                    style={BUTTON_STYLE}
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
                    style={{
                        ...BUTTON_STYLE,
                        borderColor: '#fca5a5',
                        color: '#991b1b',
                        backgroundColor: '#fef2f2',
                    }}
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
                    style={BUTTON_STYLE}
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
        <div style={{ maxWidth: '720px', margin: '0 auto' }}>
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
        <div style={{ maxWidth: '720px', margin: '0 auto' }}>
            <ChannelInspector
                politeMessage={args.politeMessage}
                assertiveMessage={args.assertiveMessage}
            />
            <LiveRegion {...args} />
        </div>
    ),
};
