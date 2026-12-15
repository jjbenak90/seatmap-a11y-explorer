export interface LiveRegionProps {
    /** Non-intrusive announcements (filter counts, seat selections) */
    politeMessage: string;
    /** Urgent announcements (zero matching seats, critical state alerts) */
    assertiveMessage: string;
    /** Optional test or landmark identifier */
    id?: string;
}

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
                className="sr-only"
                data-testid={`${id}-polite`}
            >
                {politeMessage}
            </div>
            <div
                role="alert"
                aria-live="assertive"
                aria-atomic="true"
                className="sr-only"
                data-testid={`${id}-assertive`}
            >
                {assertiveMessage}
            </div>
        </div>
    );
}
