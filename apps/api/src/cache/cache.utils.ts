export function sortObjectForCache(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sortObjectForCache(item)).sort();
  }

  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .map(([key, item]) => [key, sortObjectForCache(item)])
        .sort(),
    );
  }

  return value;
}
