// @vitest-environment node
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

async function lintSnippet(code: string, filePath: string): Promise<string[]> {
	const [result] = await eslint.lintText(code, { filePath });
	return result.messages
		.map((message) => message.ruleId)
		.filter((ruleId): ruleId is string => ruleId !== null);
}

describe('eslint.config.js rules', () => {
	it('passes valid React + TypeScript JSX code with zero errors or warnings', async () => {
		const validComponent = [
			"import type { ReactNode } from 'react';",
			'',
			'export interface PanelProps {',
			'\ttitle: string;',
			'\tchildren: ReactNode;',
			'}',
			'',
			'export function Panel({ title, children }: PanelProps) {',
			'\treturn (',
			'\t\t<section aria-label={title}>',
			'\t\t\t<h2>{title}</h2>',
			'\t\t\t{children}',
			'\t\t</section>',
			'\t);',
			'}',
			'',
		].join('\n');

		const rules = await lintSnippet(validComponent, 'src/ValidPanel.tsx');
		expect(rules).toEqual([]);
	});

	it('flags nested ternaries via no-nested-ternary', async () => {
		const code = [
			'export function classify(n: number): string {',
			"\treturn n > 8 ? 'great' : n > 5 ? 'good' : 'fair';",
			'}',
			'',
		].join('\n');

		const rules = await lintSnippet(code, 'src/lib/sample.ts');
		expect(rules).toContain('no-nested-ternary');
	});

	it('enforces inline type imports via @typescript-eslint/consistent-type-imports', async () => {
		const code = [
			"import { FilterState } from './types/venue';",
			'',
			'export function readMax(filters: FilterState): number | null {',
			'\treturn filters.maxAllInDollars;',
			'}',
			'',
		].join('\n');

		const rules = await lintSnippet(code, 'src/lib/typeImportSample.ts');
		expect(rules).toContain('@typescript-eslint/consistent-type-imports');
	});

	it('flags keyboard handlers on static elements via jsx-a11y/no-static-element-interactions', async () => {
		const code = [
			'export function StaticDiv() {',
			'\treturn <div onKeyDown={() => undefined}>Seat</div>;',
			'}',
			'',
		].join('\n');

		const rules = await lintSnippet(code, 'src/StaticDiv.tsx');
		expect(rules).toContain('jsx-a11y/no-static-element-interactions');
	});

	it('flags synchronous setState inside useEffect via react-hooks/set-state-in-effect', async () => {
		const code = [
			"import { useEffect, useState } from 'react';",
			'',
			'export function BadEffect({ value }: { value: string }) {',
			'\tconst [copy, setCopy] = useState(value);',
			'\tuseEffect(() => {',
			'\t\tsetCopy(value);',
			'\t}, [value]);',
			'\treturn <p>{copy}</p>;',
			'}',
			'',
		].join('\n');

		const rules = await lintSnippet(code, 'src/BadEffect.tsx');
		expect(rules).toContain('react-hooks/set-state-in-effect');
	});

	it('enforces react-refresh/only-export-components in component files but allows test files', async () => {
		const code = [
			'export function formatLabel(name: string): string {',
			'\treturn name.trim();',
			'}',
			'export function Demo() {',
			"\treturn <span>{formatLabel('Seat')}</span>;",
			'}',
			'',
		].join('\n');

		const componentRules = await lintSnippet(code, 'src/Demo.tsx');
		expect(componentRules).toContain(
			'react-refresh/only-export-components'
		);

		const testRules = await lintSnippet(code, 'src/Demo.test.tsx');
		expect(testRules).not.toContain('react-refresh/only-export-components');
	});

	it('enforces eslint-plugin-playwright rules in e2e spec files', async () => {
		const code = [
			"import { expect, test } from '@playwright/test';",
			'',
			"test('avoid arbitrary waits', async ({ page }) => {",
			"\tawait page.goto('/');",
			'\tawait page.waitForTimeout(500);',
			'\tawait expect(page).toHaveTitle(/SeatMap/);',
			'});',
			'',
		].join('\n');

		const rules = await lintSnippet(code, 'e2e/sample.spec.ts');
		expect(rules).toContain('playwright/no-wait-for-timeout');
	});
});
