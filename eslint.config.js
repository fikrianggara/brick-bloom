import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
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
  {
    // State layer: domain + zustand only (SYSTEM_ARCHITECTURE §2).
    files: ['src/state/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'three', message: 'src/state must not import three.' },
            { name: 'react', message: 'src/state must not import react.' },
            { name: 'react-dom', message: 'src/state must not import react-dom.' },
          ],
          patterns: [
            { group: ['three/*', 'react/*', 'react-dom/*', '@react-three/*'], message: 'src/state must not import three/react.' },
            { group: ['**/render/**', '**/ui/**'], message: 'src/state must not import render/ or ui/.' },
          ],
        },
      ],
    },
  },
  {
    // Persistence layer: domain/ only (SYSTEM_ARCHITECTURE §2).
    files: ['src/persistence/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'three', message: 'src/persistence may import domain/ only.' },
            { name: 'react', message: 'src/persistence may import domain/ only.' },
            { name: 'react-dom', message: 'src/persistence may import domain/ only.' },
            { name: 'zustand', message: 'src/persistence may import domain/ only.' },
            { name: 'gsap', message: 'src/persistence may import domain/ only.' },
          ],
          patterns: [
            { group: ['three/*', 'react/*', 'react-dom/*', '@react-three/*'], message: 'src/persistence may import domain/ only.' },
            {
              group: ['**/state/**', '**/render/**', '**/ui/**', '**/animation/**', '**/interaction/**'],
              message: 'src/persistence may import domain/ only.',
            },
          ],
        },
      ],
    },
  },
  {
    // animation/ and interaction/ must not reach into ui/ (SYSTEM_ARCHITECTURE §2).
    files: ['src/animation/**/*.{ts,tsx}', 'src/interaction/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/ui/**'], message: 'animation/ and interaction/ must not import ui/.' }] },
      ],
    },
  },
);
