import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,js}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
    },
  },
  {
    // Domain layer: pure TypeScript (SYSTEM_ARCHITECTURE §2, TRD §6).
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'three', message: 'src/domain must stay pure TS (no three).' },
            { name: 'react', message: 'src/domain must stay pure TS (no react).' },
            { name: 'react-dom', message: 'src/domain must stay pure TS (no react-dom).' },
            { name: 'gsap', message: 'src/domain must stay pure TS (no gsap).' },
            { name: 'zustand', message: 'src/domain must stay pure TS (no zustand).' },
          ],
          patterns: [
            {
              group: ['three/*', 'react/*', 'react-dom/*', 'gsap/*', 'zustand/*', '@react-three/*'],
              message: 'src/domain must stay pure TS.',
            },
          ],
        },
      ],
    },
  },
);
