import type { CSSProperties } from 'react';

export interface LiveRegionProps {
    /** Non-intrusive announcements (filter counts, seat selections) */
    politeMessage: string;
    /** Urgent announcements (zero matching seats, critical state alerts) */
    assertiveMessage: string;
    /** Optional test or landmark identifier */
    id?: string;
}

/**
 * Visually hides live-region nodes while keeping them in the accessibility tree
 * and layout flow so screen readers reliably announce text updates.
 */
const VISUALLY_HIDDEN_STYLE: CSSProperties = {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    border: 0,
};

export function LiveRegion({
    politeMessage,
    assertiveMessage,
    id = 'seatmap-live-region',
}: LiveRegionProps) {
    return (
        <div id={id} data-testid={id}>
            <div
                role="status"
                aria-live="polite"
                aria-atomic="true"
                style={VISUALLY_HIDDEN_STYLE}
                data-testid={`${id}-polite`}
            >
                {politeMessage}
            </div>
            <div
                role="alert"
                aria-live="assertive"
                aria-atomic="true"
                style={VISUALLY_HIDDEN_STYLE}
                data-testid={`${id}-assertive`}
            >
                {assertiveMessage}
            </div>
        </div>
    );
}