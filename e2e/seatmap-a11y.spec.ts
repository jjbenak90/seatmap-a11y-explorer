import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const INITIAL_ACTIVE_SEAT_NAME = /Lower Bowl 104 \(West\), Row 1, Seat 2/i;
const SECOND_SEAT_NAME = /Lower Bowl 104 \(West\), Row 1, Seat 3/i;
const LAST_AVAILABLE_SEAT_NAME = /Upper Center 208, Row C, Seat 6/i;
const SOLD_SEAT_NAME = /Lower Bowl 104 \(West\), Row 1, Seat 1/i;

async function expectNoA11yViolations(page: Page) {
	const results = await new AxeBuilder({ page })
		.withTags(WCAG_TAGS)
		.analyze();
	expect(results.violations).toEqual([]);
}

test.describe('SeatMap Explorer E2E & WCAG 2.2 AA accessibility', () => {
	test('loads cleanly with zero console/page errors, valid SVG geometry, and zero axe-core violations', async ({
		page,
	}) => {
		const consoleErrors: string[] = [];
		const pageErrors: string[] = [];

		page.on('console', (message) => {
			if (message.type() === 'error') {
				consoleErrors.push(message.text());
			}
		});
		page.on('pageerror', (error) => {
			pageErrors.push(error.message);
		});

		await page.goto('/');

		await expect(
			page.getByRole('heading', {
				level: 1,
				name: 'The Midnight Tour — Omaha Arena Night',
			})
		).toBeVisible();

		const map = page.getByRole('application', {
			name: /Interactive arena seating map/i,
		});
		await expect(map).toBeVisible();

		const box = await map.boundingBox();
		expect(box).not.toBeNull();
		expect(box!.width).toBeGreaterThan(0);
		expect(box!.height).toBeGreaterThan(0);

		await expect(
			page.getByRole('region', { name: 'Seat filter controls' })
		).toBeVisible();
		await expect(
			page.getByRole('region', { name: 'Arena seating chart' })
		).toBeVisible();
		await expect(
			page.getByRole('complementary', { name: 'Selected seat details' })
		).toBeVisible();

		await expectNoA11yViolations(page);
		expect(consoleErrors).toEqual([]);
		expect(pageErrors).toEqual([]);
	});

	test('supports skip link, single roving tabindex, 2D arrow navigation, and edge wrapping', async ({
		page,
	}) => {
		await page.goto('/');

		const map = page.getByRole('application', {
			name: /Interactive arena seating map/i,
		});
		await expect(map.locator('[role="button"][tabindex="0"]')).toHaveCount(
			1
		);

		await page.keyboard.press('Tab');
		const skipLink = page.getByRole('link', {
			name: 'Skip to interactive seat map',
		});
		await expect(skipLink).toBeFocused();
		await expect(skipLink).toBeVisible();

		await page.keyboard.press('Enter');

		const firstSeat = map.getByRole('button', {
			name: INITIAL_ACTIVE_SEAT_NAME,
		});
		await expect(firstSeat).toBeFocused();
		await expect(firstSeat).toHaveAttribute('tabindex', '0');

		const detailsPanel = page.getByRole('complementary', {
			name: 'Selected seat details',
		});
		await expect(
			detailsPanel.getByRole('heading', {
				level: 2,
				name: 'Lower Bowl 104 (West)',
			})
		).toBeVisible();
		await expect(detailsPanel.getByText('Row 1, Seat 2')).toBeVisible();

		await page.keyboard.press('ArrowRight');
		const secondSeat = map.getByRole('button', { name: SECOND_SEAT_NAME });
		await expect(secondSeat).toBeFocused();
		await expect(secondSeat).toHaveAttribute('tabindex', '0');
		await expect(firstSeat).toHaveAttribute('tabindex', '-1');
		await expect(detailsPanel.getByText('Row 1, Seat 3')).toBeVisible();

		await page.keyboard.press('End');
		const lastSeat = map.getByRole('button', {
			name: LAST_AVAILABLE_SEAT_NAME,
		});
		await expect(lastSeat).toBeFocused();

		await page.keyboard.press('ArrowRight');
		await expect(firstSeat).toBeFocused();

		await page.keyboard.press('ArrowDown');
		await expect(
			map.getByRole('button', {
				name: /Lower Bowl 104 \(West\), Row 2, Seat 2/i,
			})
		).toBeFocused();
	});

	test('synchronizes seat selection across keyboard Enter/Space and SeatDetailsPanel buttons with zero axe violations', async ({
		page,
	}) => {
		await page.goto('/');

		await page.keyboard.press('Tab');
		await page.keyboard.press('Enter');

		const map = page.getByRole('application', {
			name: /Interactive arena seating map/i,
		});
		const targetSeat = map.getByRole('button', {
			name: INITIAL_ACTIVE_SEAT_NAME,
		});
		await expect(targetSeat).toBeFocused();

		await page.keyboard.press('Enter');
		await expect(targetSeat).toHaveAttribute('aria-pressed', 'true');
		await expect(targetSeat).toContainText('✓');

		const banner = page.getByTestId('seat-confirmation-banner');
		await expect(banner).toBeVisible();
		await expect(banner).toContainText(
			/Selected: Lower Bowl 104 \(West\), Row 1, Seat 2/i
		);
		await expect(
			page.getByTestId('seatmap-live-region-polite')
		).toContainText(/Selected Lower Bowl 104 \(West\), Row 1, Seat 2/i);

		await expectNoA11yViolations(page);

		await page.keyboard.press('Space');
		await expect(targetSeat).toHaveAttribute('aria-pressed', 'false');
		await expect(banner).toBeHidden();

		const detailsPanel = page.getByRole('complementary', {
			name: 'Selected seat details',
		});
		await expect(detailsPanel.getByText('Row 1, Seat 2')).toBeVisible();

		await detailsPanel
			.getByRole('button', { name: /Select Seat/i })
			.click();
		await expect(targetSeat).toHaveAttribute('aria-pressed', 'true');
		await expect(banner).toBeVisible();

		await detailsPanel
			.getByRole('button', { name: 'Clear selection' })
			.click();
		await expect(banner).toBeHidden();
		await expect(detailsPanel.getByText(/No seat selected/i)).toBeVisible();
	});

	test('auto-clears excluded selections, announces zero-match alerts, recovers on reset, and guards sold seats', async ({
		page,
	}) => {
		await page.goto('/');

		const map = page.getByRole('application', {
			name: /Interactive arena seating map/i,
		});

		const soldSeat = map.getByRole('button', { name: SOLD_SEAT_NAME });
		await expect(soldSeat).toBeDisabled();
		const soldSeatBox = await soldSeat.boundingBox();
		expect(soldSeatBox).not.toBeNull();
		await page.mouse.click(
			soldSeatBox!.x + soldSeatBox!.width / 2,
			soldSeatBox!.y + soldSeatBox!.height / 2
		);
		await expect(soldSeat).not.toBeFocused();
		await expect(soldSeat).toHaveAttribute('aria-pressed', 'false');
		await expect(page.getByTestId('seat-confirmation-banner')).toBeHidden();

		const initialSeat = map.getByRole('button', {
			name: INITIAL_ACTIVE_SEAT_NAME,
		});
		await initialSeat.click();
		await expect(
			page.getByTestId('seat-confirmation-banner')
		).toBeVisible();

		await page.getByLabel('Section').selectOption('SEC-208');
		await expect(page.getByTestId('seat-confirmation-banner')).toBeHidden();
		await expect(map.locator('[role="button"][tabindex="0"]')).toHaveCount(
			1
		);

		await page.getByLabel('Wheelchair accessible only').check();
		await page.getByLabel('Minimum deal rating').selectOption('8.5');

		await expect(page.getByTestId('filter-match-summary')).toHaveText(
			'Showing 0 of 52 available seats'
		);
		await expect(
			page.getByTestId('seatmap-live-region-assertive')
		).toContainText(/No available seats match/i);

		await expectNoA11yViolations(page);

		await page.getByRole('button', { name: 'Reset filters' }).click();
		await expect(page.getByTestId('filter-match-summary')).toHaveText(
			'Showing 52 of 52 available seats'
		);
		await expect(map.locator('[role="button"][tabindex="0"]')).toHaveCount(
			1
		);
	});

	test('opens shortcuts modal via trigger and ? key, traps focus, freezes background, passes axe-core, and restores focus to button and SVG seats', async ({
		page,
	}) => {
		await page.goto('/');

		const root = page.locator('#root');
		const trigger = page.getByRole('button', {
			name: 'Keyboard shortcuts & legend',
		});
		await expect(trigger).toHaveAttribute('aria-keyshortcuts', '?');

		// 1. Open from header trigger -> verify dialog, inert background, Tab trap, and zero axe violations
		await trigger.click();

		const dialog = page.getByRole('dialog', {
			name: 'Keyboard Shortcuts & Visual Legend',
		});
		await expect(dialog).toBeVisible();
		await expect(dialog).toHaveAttribute('aria-modal', 'true');
		await expect(root).toHaveAttribute('inert', '');

		const closeDialogButton = dialog.getByRole('button', {
			name: 'Close dialog',
		});
		const doneButton = dialog.getByRole('button', { name: 'Done' });
		await expect(closeDialogButton).toBeFocused();

		await page.keyboard.press('Tab');
		await expect(doneButton).toBeFocused();

		await page.keyboard.press('Tab');
		await expect(closeDialogButton).toBeFocused();

		await page.keyboard.press('Shift+Tab');
		await expect(doneButton).toBeFocused();

		await expectNoA11yViolations(page);

		// Dismiss with Escape -> background un-inerts and focus returns to header trigger
		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
		await expect(root).not.toHaveAttribute('inert', '');
		await expect(trigger).toBeFocused();

		// 2. Open via global ? while focused on an SVG seat -> verify focus + focus ring + arrow keys restore
		const map = page.getByRole('application', {
			name: /Interactive arena seating map/i,
		});
		const firstSeat = map.getByRole('button', {
			name: INITIAL_ACTIVE_SEAT_NAME,
		});
		await firstSeat.focus();
		await page.keyboard.press('ArrowRight');

		const secondSeat = map.getByRole('button', { name: SECOND_SEAT_NAME });
		await expect(secondSeat).toBeFocused();
		await expect(secondSeat.getByTestId('seat-focus-ring')).toBeVisible();

		await page.keyboard.press('?');
		await expect(dialog).toBeVisible();

		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
		await expect(secondSeat).toBeFocused();
		await expect(secondSeat.getByTestId('seat-focus-ring')).toBeVisible();

		await page.keyboard.press('ArrowRight');
		await expect(
			map.getByRole('button', {
				name: /Lower Bowl 104 \(West\), Row 1, Seat 4/i,
			})
		).toBeFocused();

		// 3. Pressing ? inside a form control does not open the modal
		await page.getByLabel('Section').focus();
		await page.keyboard.press('?');
		await expect(dialog).toBeHidden();
	});
});
