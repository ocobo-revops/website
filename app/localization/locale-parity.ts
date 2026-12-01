/**
 * Key comparison between translation files, used by the FR/EN parity test.
 */

/** One translation file per namespace, for each language. */
type LocaleTree = Record<string, Record<string, unknown>>;

export type ParityGap = {
  namespace: string;
  /** Dotted path of the missing key, or null when the whole namespace is missing. */
  key: string | null;
  missingIn: string;
};

const isBranch = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && Object.keys(value).length > 0;

/** Marks an empty array or object, so it differs from a text value. */
const emptyMarker = (value: unknown): string => {
  if (Array.isArray(value)) return '[]';
  if (typeof value === 'object' && value !== null) return '{}';
  return '';
};

/**
 * Dotted paths of every leaf value. Array items count by index. An empty
 * array or object ends with `[]` or `{}`.
 */
export const listKeyPaths = (value: unknown, prefix = ''): string[] => {
  if (!isBranch(value)) {
    const leaf = `${prefix}${emptyMarker(value)}`;
    return leaf ? [leaf] : [];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    listKeyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
};

/** Every namespace or key that one language has and another lacks. */
export const findParityGaps = (locales: LocaleTree): ParityGap[] => {
  const languages = Object.keys(locales);
  const namespaces = [
    ...new Set(languages.flatMap((lang) => Object.keys(locales[lang]))),
  ].sort();

  return namespaces.flatMap((namespace) => {
    const present = languages.filter((lang) =>
      Object.hasOwn(locales[lang], namespace),
    );
    const missingNamespace = languages
      .filter((lang) => !present.includes(lang))
      .map((lang) => ({ namespace, key: null, missingIn: lang }));

    const keysByLang = new Map(
      present.map((lang) => [
        lang,
        new Set(listKeyPaths(locales[lang][namespace])),
      ]),
    );
    const allKeys = [
      ...new Set([...keysByLang.values()].flatMap((keys) => [...keys])),
    ].sort();
    const missingKeys = allKeys.flatMap((key) =>
      present
        .filter((lang) => !keysByLang.get(lang)?.has(key))
        .map((lang) => ({ namespace, key, missingIn: lang })),
    );

    return [...missingNamespace, ...missingKeys];
  });
};
