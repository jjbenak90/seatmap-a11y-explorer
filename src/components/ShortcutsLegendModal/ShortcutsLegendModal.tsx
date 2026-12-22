import { Modal } from '@jjbenak/accessible-ui-primitives';
import { useId } from 'react';

export interface ShortcutsLegendModalProps {
	/** Controls whether the keyboard shortcuts and visual legend dialog is open */
	isOpen: boolean;
	/** Called when the dialog requests dismissal via Escape, Close button, or backdrop click */
	onClose: () => void;
}

interface ShortcutRow {
	id: string;
	keys: readonly string[];
	action: string;
}

type LegendSwatchVariant =
	| 'standard'
	| 'ada'
	| 'great-deal'
	| 'good-deal'
	| 'fair-price'
	| 'above-median'
	| 'selected'
	| 'sold'
	| 'filtered-out'
	| 'focused';

interface LegendEntry {
	id: LegendSwatchVariant;
	label: string;
	description: string;
}

const KEYBOARD_SHORTCUTS: readonly ShortcutRow[] = [
	{
		id: 'tab',
		keys: ['Tab', 'Shift + Tab'],
		action: 'Move between the skip link, filter controls, active seat on the map, and seat details panel.',
	},
	{
		id: 'arrows',
		keys: ['↑', '↓', '←', '→'],
		action: 'Navigate available seats spatially across rows and sections (wraps at edges).',
	},
	{
		id: 'home-end',
		keys: ['Home', 'End'],
		action: 'Jump to the first or last matching available seat on the seating chart.',
	},
	{
		id: 'select',
		keys: ['Enter', 'Space'],
		action: 'Select or deselect the currently focused available seat.',
	},
	{
		id: 'help',
		keys: ['?'],
		action: 'Open this keyboard shortcuts and visual legend dialog.',
	},
	{
		id: 'escape',
		keys: ['Escape'],
		action: 'Close this dialog and return focus to your previous element.',
	},
];

const VISUAL_LEGEND_ENTRIES: readonly LegendEntry[] = [
	{
		id: 'standard',
		label: 'Standard seat',
		description: 'Circle marker',
	},
	{
		id: 'ada',
		label: 'Wheelchair accessible (ADA)',
		description: 'Rounded square marker',
	},
	{
		id: 'great-deal',
		label: 'Great Deal (8.5–10)',
		description: 'Green fill with centered white dot',
	},
	{
		id: 'good-deal',
		label: 'Good Deal (7.0–8.4)',
		description: 'Teal fill',
	},
	{
		id: 'fair-price',
		label: 'Fair Price (5.0–6.9)',
		description: 'Amber fill',
	},
	{
		id: 'above-median',
		label: 'Above Median (< 5.0)',
		description: 'Rust orange fill',
	},
	{
		id: 'selected',
		label: 'Selected seat',
		description: 'Blue fill with checkmark (✓)',
	},
	{
		id: 'sold',
		label: 'Sold / unavailable',
		description: 'Muted slate fill with cross (×)',
	},
	{
		id: 'filtered-out',
		label: 'Filtered out',
		description: 'Dimmed light gray marker',
	},
	{
		id: 'focused',
		label: 'Keyboard focus',
		description: 'High-contrast white and blue double ring',
	},
];

function renderLegendSwatch(variant: LegendSwatchVariant) {
	switch (variant) {
		case 'standard':
			return (
				<circle
					cx={0}
					cy={0}
					r={10}
					fill="#0f766e"
					stroke="#0f172a"
					strokeWidth={1.25}
				/>
			);
		case 'ada':
			return (
				<rect
					x={-10}
					y={-10}
					width={20}
					height={20}
					rx={5}
					fill="#0f766e"
					stroke="#0f172a"
					strokeWidth={1.25}
				/>
			);
		case 'great-deal':
			return (
				<>
					<circle
						cx={0}
						cy={0}
						r={10}
						fill="#15803d"
						stroke="#0f172a"
						strokeWidth={1.25}
					/>
					<circle cx={0} cy={0} r={2.5} fill="#ffffff" />
				</>
			);
		case 'good-deal':
			return (
				<circle
					cx={0}
					cy={0}
					r={10}
					fill="#0f766e"
					stroke="#0f172a"
					strokeWidth={1.25}
				/>
			);
		case 'fair-price':
			return (
				<circle
					cx={0}
					cy={0}
					r={10}
					fill="#b45309"
					stroke="#0f172a"
					strokeWidth={1.25}
				/>
			);
		case 'above-median':
			return (
				<circle
					cx={0}
					cy={0}
					r={10}
					fill="#7c2d12"
					stroke="#0f172a"
					strokeWidth={1.25}
				/>
			);
		case 'selected':
			return (
				<>
					<circle
						cx={0}
						cy={0}
						r={10}
						fill="#1d4ed8"
						stroke="#0f172a"
						strokeWidth={1.25}
					/>
					<text
						x={0}
						y={4}
						textAnchor="middle"
						fill="#ffffff"
						fontSize="11"
						fontWeight="700"
					>
						✓
					</text>
				</>
			);
		case 'sold':
			return (
				<>
					<circle
						cx={0}
						cy={0}
						r={10}
						fill="#94a3b8"
						stroke="#0f172a"
						strokeWidth={1.25}
					/>
					<text
						x={0}
						y={4}
						textAnchor="middle"
						fill="#1e293b"
						fontSize="10"
						fontWeight="700"
					>
						×
					</text>
				</>
			);
		case 'filtered-out':
			return (
				<circle
					cx={0}
					cy={0}
					r={10}
					fill="#e2e8f0"
					stroke="#94a3b8"
					strokeWidth={1.25}
					opacity={0.45}
				/>
			);
		case 'focused':
			return (
				<>
					<circle
						cx={0}
						cy={0}
						r={13}
						fill="none"
						stroke="#ffffff"
						strokeWidth={4}
					/>
					<circle
						cx={0}
						cy={0}
						r={13}
						fill="none"
						stroke="#2563eb"
						strokeWidth={2.5}
					/>
					<circle
						cx={0}
						cy={0}
						r={9}
						fill="#0f766e"
						stroke="#0f172a"
						strokeWidth={1.25}
					/>
				</>
			);
	}
}

export function ShortcutsLegendModal({
	isOpen,
	onClose,
}: ShortcutsLegendModalProps) {
	const baseId = useId();
	const shortcutsHeadingId = `${baseId}-shortcuts`;
	const legendHeadingId = `${baseId}-legend`;

	return (
		<Modal
			isOpen={isOpen}
			onClose={onClose}
			title="Keyboard Shortcuts & Visual Legend"
			description="Navigate the arena seating chart with your keyboard and identify seat states using shape, glyph, and color cues."
			className="max-h-[85vh] max-w-2xl overflow-y-auto"
		>
			<div
				data-testid="shortcuts-legend-modal-content"
				className="flex flex-col gap-5 text-slate-900 dark:text-neutral-100"
			>
				<section aria-labelledby={shortcutsHeadingId}>
					<h3
						id={shortcutsHeadingId}
						className="m-0 mb-2 text-sm font-bold tracking-wide text-slate-900 uppercase dark:text-neutral-100"
					>
						Keyboard Navigation
					</h3>
					<table className="w-full border-collapse text-left text-sm">
						<thead>
							<tr className="border-b border-slate-200 dark:border-neutral-700">
								<th
									scope="col"
									className="py-1.5 pr-4 font-semibold text-slate-700 dark:text-neutral-300"
								>
									Keys
								</th>
								<th
									scope="col"
									className="py-1.5 font-semibold text-slate-700 dark:text-neutral-300"
								>
									Action
								</th>
							</tr>
						</thead>
						<tbody>
							{KEYBOARD_SHORTCUTS.map((row) => (
								<tr
									key={row.id}
									className="border-b border-slate-100 last:border-b-0 dark:border-neutral-800"
								>
									<td className="py-2 pr-4 align-top whitespace-nowrap">
										<span className="inline-flex flex-wrap gap-1">
											{row.keys.map((keyLabel) => (
												<kbd
													key={keyLabel}
													className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-900 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100"
												>
													{keyLabel}
												</kbd>
											))}
										</span>
									</td>
									<td className="py-2 text-slate-700 dark:text-neutral-300">
										{row.action}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</section>

				<section aria-labelledby={legendHeadingId}>
					<h3
						id={legendHeadingId}
						className="m-0 mb-2 text-sm font-bold tracking-wide text-slate-900 uppercase dark:text-neutral-100"
					>
						Seat Map Visual Legend
					</h3>
					<ul
						data-testid="visual-legend-list"
						className="m-0 grid list-none grid-cols-1 gap-2 p-0 text-sm sm:grid-cols-2"
					>
						{VISUAL_LEGEND_ENTRIES.map((entry) => (
							<li
								key={entry.id}
								className="flex items-center gap-2.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-neutral-700 dark:bg-neutral-800/60"
							>
								<svg
									viewBox="-16 -16 32 32"
									aria-hidden="true"
									className="h-7 w-7 shrink-0"
								>
									{renderLegendSwatch(entry.id)}
								</svg>
								<div className="flex flex-col leading-snug">
									<span className="font-semibold text-slate-900 dark:text-neutral-100">
										{entry.label}
									</span>
									<span className="text-xs text-slate-700 dark:text-neutral-300">
										{entry.description}
									</span>
								</div>
							</li>
						))}
					</ul>
				</section>

				<div className="flex justify-end border-t border-slate-200 pt-3 dark:border-neutral-700">
					<button
						type="button"
						onClick={onClose}
						className="cursor-pointer rounded-md border border-blue-800 bg-blue-700 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
					>
						Done
					</button>
				</div>
			</div>
		</Modal>
	);
}
