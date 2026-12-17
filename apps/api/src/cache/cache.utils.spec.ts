import { sortObjectForCache } from './cache.utils';

const toKey = (value: unknown) => JSON.stringify(sortObjectForCache(value));

describe('sortObjectForCache', () => {
  it('gives the same result for any order of the fields', () => {
    expect(toKey({ a: 1, b: { c: 2, d: 3 } })).toBe(toKey({ b: { d: 3, c: 2 }, a: 1 }));
  });

  it('gives the same result for any order of the values in a list', () => {
    expect(toKey({ codes: ['telegram', 'linkedin'] })).toBe(
      toKey({ codes: ['linkedin', 'telegram'] }),
    );
  });

  it('sorts the fields of the objects inside a list', () => {
    expect(toKey([{ a: 1, b: ['y', 'x'] }])).toBe(toKey([{ b: ['x', 'y'], a: 1 }]));
  });

  it('gives different results for different values', () => {
    expect(toKey({ from: 1, to: null })).not.toBe(toKey({ from: null, to: 1 }));
  });

  it.each([null, 0, '', false, 'text'])('leaves %p as it is', (value) => {
    expect(sortObjectForCache(value)).toBe(value);
  });

  it('does not change the original value', () => {
    const value = { codes: ['telegram', 'linkedin'], a: 1 };

    sortObjectForCache(value);

    expect(JSON.stringify(value)).toBe('{"codes":["telegram","linkedin"],"a":1}');
  });
});
