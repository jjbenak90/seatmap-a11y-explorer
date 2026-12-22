import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { ShortcutsLegendModal } from './ShortcutsLegendModal';

function InteractiveShortcutsModalWrapper({
	initialOpen = false,
}: {
	initialOpen?: boolean;
}) {
	const [isOpen, setIsOpen] = useState(initialOpen);

	return (
		<div className="flex flex-col items-start gap-3 font-sans">
			<button
				type="button"
				onClick={() => setIsOpen(true)}
				className="cursor-pointer rounded-md border border-slate-400 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
			>
				Keyboard shortcuts &amp; legend (?)
			</button>

			<ShortcutsLegendModal
				isOpen={isOpen}
				onClose={() => setIsOpen(false)}
			/>
		</div>
	);
}

const meta: Meta<typeof ShortcutsLegendModal> = {
	title: 'Components/ShortcutsLegendModal',
	component: ShortcutsLegendModal,
	parameters: {
		layout: 'padded',
	},
	args: {
		isOpen: true,
		onClose: fn(),
	},
};

export default meta;
type Story = StoryObj<typeof ShortcutsLegendModal>;

export const DefaultInteractive: Story = {
	render: () => <InteractiveShortcutsModalWrapper />,
	play: async ({ canvas, step }) => {
		const body = within(document.body);

		await step(
			'Open modal from trigger and verify dialog structure',
			async () => {
				const trigger = await canvas.findByRole('button', {
					name: /Keyboard shortcuts & legend/i,
				});
				await userEvent.click(trigger);

				const dialog = await body.findByRole('dialog', {
					name: 'Keyboard Shortcuts & Visual Legend',
				});
				await expect(dialog).toHaveAttribute('aria-modal', 'true');
				await expect(
					within(dialog).getByRole('region', {
						name: 'Keyboard Navigation',
					})
				).toBeInTheDocument();
				await expect(
					within(dialog).getByRole('region', {
						name: 'Seat Map Visual Legend',
					})
				).toBeInTheDocument();
			}
		);

		await step(
			'Dismiss with Escape and verify focus returns to trigger',
			async () => {
				await userEvent.keyboard('{Escape}');
				await waitFor(async () => {
					await expect(body.queryByRole('dialog')).toBeNull();
				});

				const trigger = await canvas.findByRole('button', {
					name: /Keyboard shortcuts & legend/i,
				});
				await expect(trigger).toHaveFocus();
			}
		);
	},
};

export const OpenByDefault: Story = {
	render: () => <InteractiveShortcutsModalWrapper initialOpen />,
};
