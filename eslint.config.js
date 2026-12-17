import js from '@eslint/js';

export default [
  { ignores: ['node_modules/'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        clearTimeout: 'readonly',
        console: 'readonly',
        crypto: 'readonly',
        globalThis: 'readonly',
        setTimeout: 'readonly',
        TextEncoder: 'readonly',
        URL: 'readonly',
        structuredClone: 'readonly',
      },
    },
  },
];
