import type { Product } from './types';
import { distanceKm } from './geo';
import type { Location } from './types';

export type FeedSort = 'shuffle' | 'most_ordered' | 'most_liked' | 'newest' | 'nearest';

function safeLogNorm(value: number, p95: number): number {
  const denom = Math.log(1 + Math.max(p95, 1));
  if (denom === 0) return 0;
  return Math.min(1, Math.log(1 + Math.max(0, value)) / denom);
}

function recencyScore(createdAt: string, halfLifeHours = 72): number {
  const ageHours = Math.max(0, (Date.now() - new Date(createdAt).getTime()) / 3600000);
  return Math.exp(-ageHours / halfLifeHours);
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 1;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx] || 1;
}

export interface ScoredProduct extends Product {
  score: number;
  distanceKm?: number;
}

export function rankProducts(
  products: Product[],
  sort: FeedSort,
  opts?: { userLocation?: Location; storeLocations?: Record<string, Location>; seed?: number },
): ScoredProduct[] {
  const p95Orders = percentile(products.map((p) => p.ordersCount), 95);
  const p95Likes = percentile(products.map((p) => p.likesCount), 95);
  const p95Views = percentile(products.map((p) => p.viewsCount), 95);

  const scored: ScoredProduct[] = products.map((p) => {
    const o = safeLogNorm(p.ordersCount, p95Orders);
    const l = safeLogNorm(p.likesCount, p95Likes);
    const cr = safeLogNorm(p.viewsCount > 0 ? p.ordersCount / p.viewsCount : 0, (p95Orders / Math.max(p95Views, 1)) || 1);
    const r = recencyScore(p.createdAt);
    const sq = 0.7; // MVP placeholder: store quality factor.

    let score = 0;
    if (sort === 'shuffle') {
      // Random feed: the final order is shuffled with a per-page-load seed.
      score = 0;
    } else if (sort === 'most_ordered') {
      score = 0.55 * o + 0.20 * l + 0.10 * cr + 0.10 * r + 0.05 * sq;
    } else if (sort === 'most_liked') {
      score = 0.55 * l + 0.20 * o + 0.10 * cr + 0.10 * r + 0.05 * sq;
    } else if (sort === 'newest') {
      score = r;
    } else {
      // nearest: lower distance is better; convert to score bonus.
      score = 0.6 * o + 0.2 * l + 0.2 * r;
    }

    let distance: number | undefined;
    if (opts?.userLocation && opts.storeLocations?.[p.storeId]) {
      distance = distanceKm(opts.userLocation, opts.storeLocations[p.storeId]);
    }
    return { ...p, score, distanceKm: distance };
  });

  if (sort === 'shuffle') {
    // ترتيب عشوائي ثابت خلال نفس تحميل الصفحة، ويتغيّر عند كل إعادة تحميل.
    return diversify(seededShuffle(scored, opts?.seed ?? 1), 2, 10);
  }

  const sorted = scored.sort((a, b) => {
    if (sort === 'nearest') {
      const da = a.distanceKm ?? Number.POSITIVE_INFINITY;
      const db = b.distanceKm ?? Number.POSITIVE_INFINITY;
      if (da !== db) return da - db;
    }
    if (sort === 'newest') {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return diversify(sorted, 2, 10);
}

/** Deterministic Fisher-Yates shuffle so a reload changes the order, not every render. */
function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let state = (seed || 1) >>> 0;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Diversity rerank: avoid showing too many products from the same store
 * in a row/window. maxPerStore controls consecutive/store density.
 */
function diversify(items: ScoredProduct[], maxPerStore: number, windowSize: number): ScoredProduct[] {
  const result: ScoredProduct[] = [];
  const pool = [...items];
  while (pool.length > 0) {
    let pickedIndex = -1;
    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[i];
      const recentWindow = result.slice(-windowSize);
      const storeCount = recentWindow.filter((p) => p.storeId === candidate.storeId).length;
      if (storeCount < maxPerStore) {
        pickedIndex = i;
        break;
      }
    }
    // If every remaining candidate violates diversity, relax and pick the top.
    if (pickedIndex === -1) pickedIndex = 0;
    result.push(pool.splice(pickedIndex, 1)[0]);
  }
  return result;
}
