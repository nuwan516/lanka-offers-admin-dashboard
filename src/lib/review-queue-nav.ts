/**
 * Session-scoped navigation context for the review workspace.
 * Populated by ReviewQueuePage from the active server-side filter so
 * Prev/Next stay within the same triage set (view / bank / search).
 */

export const REVIEW_QUEUE_NAV_KEY = 'lankaOffers.reviewQueueNav.v1';
export const REVIEW_QUEUE_NAV_LIMIT = 500;

export interface ReviewQueueNavContext {
  ids: string[];
  total: number;
  view?: string;
  bank?: string;
  search?: string;
  savedAt: string;
}

export function saveReviewQueueNav(ctx: Omit<ReviewQueueNavContext, 'savedAt'>): void {
  try {
    const payload: ReviewQueueNavContext = {
      ...ctx,
      ids: [...new Set(ctx.ids.filter(Boolean))],
      savedAt: new Date().toISOString(),
    };
    sessionStorage.setItem(REVIEW_QUEUE_NAV_KEY, JSON.stringify(payload));
  } catch {
    // Private mode / quota — navigation simply falls back to no prev/next.
  }
}

export function loadReviewQueueNav(): ReviewQueueNavContext | null {
  try {
    const raw = sessionStorage.getItem(REVIEW_QUEUE_NAV_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ReviewQueueNavContext;
    if (!Array.isArray(parsed.ids)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function findReviewQueueNeighbors(
  currentId: string,
  ctx: ReviewQueueNavContext | null = loadReviewQueueNav()
): { prevId: string | null; nextId: string | null; index: number; total: number } {
  if (!ctx || ctx.ids.length === 0) {
    return { prevId: null, nextId: null, index: -1, total: 0 };
  }
  const index = ctx.ids.indexOf(currentId);
  if (index < 0) {
    return { prevId: null, nextId: null, index: -1, total: ctx.ids.length };
  }
  return {
    prevId: index > 0 ? ctx.ids[index - 1] : null,
    nextId: index < ctx.ids.length - 1 ? ctx.ids[index + 1] : null,
    index,
    total: ctx.ids.length,
  };
}

/** Queue return URL that restores the same triage filters. */
export function reviewQueueHref(ctx: ReviewQueueNavContext | null): string {
  if (!ctx) return '/review-queue';
  const params = new URLSearchParams();
  if (ctx.bank) params.set('bank', ctx.bank);
  if (ctx.view && ctx.view !== 'changed') params.set('view', ctx.view);
  const qs = params.toString();
  return qs ? `/review-queue?${qs}` : '/review-queue';
}
