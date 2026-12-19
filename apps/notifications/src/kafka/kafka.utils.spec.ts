import { toRetryDelay } from './kafka.utils';

describe('toRetryDelay', () => {
  it.each([
    [1, 3000],
    [2, 6000],
    [3, 12000],
    [4, 24000],
    [5, 48000],
  ])('doubles the delay with every failure: failure %i waits %i ms', (failureCount, delay) => {
    expect(toRetryDelay(failureCount)).toBe(delay);
  });

  it.each([6, 7, 20, 5000])('never waits longer than a minute: failure %i', (failureCount) => {
    expect(toRetryDelay(failureCount)).toBe(60000);
  });
});
