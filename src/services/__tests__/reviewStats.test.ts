import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { calculateReviewStatistics } from '../reviewStats';

describe('calculateReviewStatistics', () => {
  it('returns a zero average and an empty five-to-one distribution when there are no reviews', () => {
    const stats = calculateReviewStatistics([]);

    assert.equal(stats.count, 0);
    assert.equal(stats.average, 0);
    assert.deepEqual(stats.distribution, [0, 0, 0, 0, 0]);
  });

  it('rounds the average to one decimal place', () => {
    const stats = calculateReviewStatistics([{ rating: 5 }, { rating: 4 }, { rating: 4 }]);

    assert.equal(stats.count, 3);
    assert.equal(stats.average, 4.3);
  });

  it('counts ratings from five stars down to one star', () => {
    const stats = calculateReviewStatistics([
      { rating: 5 },
      { rating: 5 },
      { rating: 4 },
      { rating: 3 },
      { rating: 2 },
      { rating: 1 },
      { rating: 1 },
    ]);

    assert.deepEqual(stats.distribution, [2, 1, 1, 1, 2]);
    assert.equal(stats.distribution.reduce((sum, count) => sum + count, 0), stats.count);
  });
});