import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';
import viteConfig from '../../vite.config.ts';
import vitestConfig from '../../vitest.config.ts';

const root = resolve(__dirname, '../..');

describe('TKT-001 AC-1: scaffold scripts and vite config', () => {
  it('vite config uses dev port 5190 strict, preview 4190 and base ./', () => {
    expect(viteConfig.base).toBe('./');
    expect(viteConfig.server?.port).toBe(5190);
    expect(viteConfig.server?.strictPort).toBe(true);
    expect(viteConfig.preview?.port).toBe(4190);
  });

  it('package.json exposes typecheck, lint, test, build, dev, preview scripts', () => {
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts.typecheck).toContain('tsc --noEmit');
    expect(pkg.scripts.lint).toContain('eslint');
    expect(pkg.scripts.test).toBe('vitest run');
    expect(pkg.scripts.build).toContain('vite build');
    expect(pkg.scripts.dev).toBe('vite');
    expect(pkg.scripts.preview).toBe('vite preview');
  });
});

describe('TKT-001 AC-2: ESLint forbids three/react/gsap/zustand in src/domain', () => {
  const eslint = new ESLint({ cwd: root });
  const forbidden = [
    "import * as THREE from 'three';",
    "import { useState } from 'react';",
    "import gsap from 'gsap';",
    "import { create } from 'zustand';",
    "import { Canvas } from '@react-three/fiber';",
    "import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';",
  ];

  it.each(forbidden)('rejects `%s` in src/domain', async (code) => {
    const [result] = await eslint.lintText(`${code}\nexport const x = 1;\n`, {
      filePath: resolve(root, 'src/domain/x.ts'),
    });
    const ruleIds = result!.messages.filter((m) => m.severity === 2).map((m) => m.ruleId);
    expect(ruleIds).toContain('no-restricted-imports');
  }, 30_000);

  it('allows the same import outside src/domain', async () => {
    const [result] = await eslint.lintText("import gsap from 'gsap';\nexport const g = gsap;\n", {
      filePath: resolve(root, 'src/animation/x.ts'),
    });
    expect(result!.messages.filter((m) => m.ruleId === 'no-restricted-imports')).toHaveLength(0);
  }, 30_000);
});

describe('TKT-001 AC-9: coverage gate for src/domain', () => {
  it('vitest coverage uses v8 and enforces >= 90% lines on src/domain', () => {
    const coverage = vitestConfig.test?.coverage as {
      provider: string;
      thresholds: Record<string, { lines: number }>;
    };
    expect(coverage.provider).toBe('v8');
    expect(coverage.thresholds['src/domain/**']!.lines).toBeGreaterThanOrEqual(90);
  });
});

describe('TKT-006 AC-5: index.html carries the CSP meta from SYSTEM_ARCHITECTURE §7', () => {
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');
  const doc = readFileSync(resolve(root, 'docs/SYSTEM_ARCHITECTURE.md'), 'utf8');
  const expected = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'";

  it('the documented policy is the one we expect', () => {
    expect(doc).toContain(`\`${expected}\``);
  });

  it('meta http-equiv Content-Security-Policy with exactly that content, before any script', () => {
    const meta = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"\s*\/?>/.exec(html);
    expect(meta?.[1]).toBe(expected);
    expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.indexOf('<script'));
  });
});
