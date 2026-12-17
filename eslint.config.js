import js from '@eslint/js';

export default [
  { ignores: ['node_modules/'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        crypto: 'readonly',
        globalThis: 'readonly',
        TextEncoder: 'readonly',
        URL: 'readonly',
        structuredClone: 'readonly',
      },
    },
  },
];
