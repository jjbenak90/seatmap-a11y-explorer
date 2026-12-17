import type { Meta, StoryObj } from '@storybook/react';
import { App } from './App';
import { DEFAULT_FILTER_STATE } from './types/venue';

const meta: Meta<typeof App> = {
	title: 'App/SeatMapExplorer',
	component: App,
	parameters: {
		layout: 'fullscreen',
	},
};

export default meta;
type Story = StoryObj<typeof App>;

export const Default: Story = {};

export const WithPreselectedSeat: Story = {
	args: {
		initialSelectedSeatId: 'SEC-104-3-1',
	},
};

export const ActiveFilters: Story = {
	args: {
		initialFilters: {
			...DEFAULT_FILTER_STATE,
			maxAllInDollars: 250,
			minDealScore: 7.5,
			sectionIds: ['SEC-104'],
			aisleOnly: true,
		},
	},
};
