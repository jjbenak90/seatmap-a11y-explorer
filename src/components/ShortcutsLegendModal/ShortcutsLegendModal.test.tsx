import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ShortcutsLegendModal } from './ShortcutsLegendModal';

const EXPECTED_SHORTCUT_ROW_COUNT = 6;
const EXPECTED_LEGEND_ENTRY_COUNT = 10;

describe('ShortcutsLegendModal', () => {
	it('renders nothing when closed', () => {
		render(<ShortcutsLegendModal isOpen={false} onClose={vi.fn()} />);

		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('renders an accessible modal dialog with keyboard shortcuts table and non-color visual legend', async () => {
		render(<ShortcutsLegendModal isOpen={true} onClose={vi.fn()} />);

		const dialog = await screen.findByRole('dialog', {
			name: 'Keyboard Shortcuts & Visual Legend',
		});
		expect(dialog).toHaveAttribute('aria-modal', 'true');
		expect(dialog).toHaveAttribute('aria-describedby');

		const shortcutsRegion = within(dialog).getByRole('region', {
			name: 'Keyboard Navigation',
		});
		const table = within(shortcutsRegion).getByRole('table');
		const dataRows = within(table).getAllByRole('row').slice(1);
		expect(dataRows).toHaveLength(EXPECTED_SHORTCUT_ROW_COUNT);

		const legendRegion = within(dialog).getByRole('region', {
			name: 'Seat Map Visual Legend',
		});
		const legendItems = within(legendRegion).getAllByRole('listitem');
		expect(legendItems).toHaveLength(EXPECTED_LEGEND_ENTRY_COUNT);
		expect(
			within(legendRegion).getByText('Wheelchair accessible (ADA)')
		).toBeInTheDocument();
		expect(
			within(legendRegion).getByText('Great Deal (8.5–10)')
		).toBeInTheDocument();
		expect(
			within(legendRegion).getByText('Keyboard focus')
		).toBeInTheDocument();
	});

	it('invokes onClose via the header Close dialog button, Done button, and Escape key', async () => {
		const user = userEvent.setup();
		const onClose = vi.fn();

		render(<ShortcutsLegendModal isOpen={true} onClose={onClose} />);

		const dialog = await screen.findByRole('dialog', {
			name: 'Keyboard Shortcuts & Visual Legend',
		});

		await user.click(
			within(dialog).getByRole('button', { name: 'Close dialog' })
		);
		expect(onClose).toHaveBeenCalledTimes(1);

		await user.click(within(dialog).getByRole('button', { name: 'Done' }));
		expect(onClose).toHaveBeenCalledTimes(2);

		await user.keyboard('{Escape}');
		expect(onClose).toHaveBeenCalledTimes(3);
	});
});
