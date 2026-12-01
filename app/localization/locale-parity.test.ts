/**
 * @vitest-environment node
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { findParityGaps, listKeyPaths } from './locale-parity';
import { languages, resources } from './resources';

describe('listKeyPaths', () => {
  it('lists the leaf paths of nested objects and arrays', () => {
    expect(
      listKeyPaths({ nav: { home: 'Accueil' }, items: ['a', ['b']] }),
    ).toEqual(['nav.home', 'items.0', 'items.1.0']);
  });

  it('marks an empty object or array, so it differs from a text', () => {
    expect(listKeyPaths({ empty: {}, none: [], text: '' })).toEqual([
      'empty{}',
      'none[]',
      'text',
    ]);
  });
});

describe('findParityGaps', () => {
  it('finds nothing when both languages share every key', () => {
    expect(
      findParityGaps({
        fr: { common: { a: 'x' } },
        en: { common: { a: 'y' } },
      }),
    ).toEqual([]);
  });

  it('names the namespace, the key and the language missing it', () => {
    expect(
      findParityGaps({
        fr: { common: { a: 'x', onlyFr: 'x' } },
        en: { common: { a: 'y', onlyEn: 'y' } },
      }),
    ).toEqual([
      { namespace: 'common', key: 'onlyEn', missingIn: 'fr' },
      { namespace: 'common', key: 'onlyFr', missingIn: 'en' },
    ]);
  });

  it('reports a namespace present in one language only', () => {
    expect(
      findParityGaps({
        fr: { common: {}, home: { a: 'x' } },
        en: { common: {} },
      }),
    ).toEqual([{ namespace: 'home', key: null, missingIn: 'en' }]);
  });
});

const LOCALES_DIR = join(__dirname, '../../locales');

const namespacesOnDisk = (lang: string): string[] =>
  readdirSync(join(LOCALES_DIR, lang))
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.replace(/\.json$/, ''))
    .sort();

describe('translations served to the site', () => {
  it('have the same namespaces and keys in every language', () => {
    expect(findParityGaps(resources)).toEqual([]);
  });

  it.each(languages)('register every %s translation file', (lang) => {
    expect(Object.keys(resources[lang]).sort()).toEqual(namespacesOnDisk(lang));
  });
});
