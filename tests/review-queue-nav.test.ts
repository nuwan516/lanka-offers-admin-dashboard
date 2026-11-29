import { describe, expect, it } from 'vitest';
import {
  findReviewQueueNeighbors,
  reviewQueueHref,
  type ReviewQueueNavContext,
} from '../src/lib/review-queue-nav';

describe('review queue navigation helpers', () => {
  const ctx: ReviewQueueNavContext = {
    ids: ['a', 'b', 'c'],
    total: 3,
    view: 'staged',
    bank: 'hnb',
    savedAt: '2026-10-18T00:00:00.000Z',
  };

  it('finds prev/next within the saved filter set', () => {
    expect(findReviewQueueNeighbors('b', ctx)).toEqual({
      prevId: 'a',
      nextId: 'c',
      index: 1,
      total: 3,
    });
    expect(findReviewQueueNeighbors('a', ctx).prevId).toBeNull();
    expect(findReviewQueueNeighbors('c', ctx).nextId).toBeNull();
  });

  it('returns empty neighbors when the current id is not in the set', () => {
    expect(findReviewQueueNeighbors('missing', ctx)).toEqual({
      prevId: null,
      nextId: null,
      index: -1,
      total: 3,
    });
  });

  it('builds a queue href that restores bank and view filters', () => {
    expect(reviewQueueHref(ctx)).toBe('/review-queue?bank=hnb&view=staged');
    expect(reviewQueueHref({ ...ctx, view: 'changed', bank: undefined })).toBe('/review-queue');
  });
});
