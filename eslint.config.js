import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import playwright from 'eslint-plugin-playwright';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
	{
		ignores: [
			'dist',
			'storybook-static',
			'coverage',
			'playwright-report',
			'test-results',
			'node_modules',
		],
	},
	js.configs.recommended,
	...tseslint.configs.recommended,
	jsxA11y.flatConfigs.recommended,
	reactHooks.configs.flat['recommended-latest'],
	reactRefresh.configs.vite,
	{
		files: ['**/*.{ts,tsx}'],
		languageOptions: {
			ecmaVersion: 2022,
			globals: globals.browser,
		},
		rules: {
			'no-nested-ternary': 'error',
			'@typescript-eslint/consistent-type-imports': [
				'error',
				{
					prefer: 'type-imports',
					fixStyle: 'inline-type-imports',
				},
			],
		},
	},
	{
		files: ['**/*.{test,spec,stories}.{ts,tsx}'],
		rules: {
			'react-refresh/only-export-components': 'off',
		},
	},
	{
		...playwright.configs['flat/recommended'],
		files: ['e2e/**/*.{test,spec}.ts'],
		languageOptions: {
			ecmaVersion: 2022,
			globals: globals.node,
		},
	},
	{
		files: ['playwright.config.ts', 'eslint.config.test.ts'],
		languageOptions: {
			ecmaVersion: 2022,
			globals: globals.node,
		},
	},
	eslintConfigPrettier
);
