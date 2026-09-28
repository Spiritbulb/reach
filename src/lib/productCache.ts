import type { Product } from './reach';

const cache = new Map<string, Product>();

export const productCache = {
  set: (p: Product) => cache.set(p.id, p),
  setMany: (ps: Product[]) => ps.forEach((p) => cache.set(p.id, p)),
  get: (id: string) => cache.get(id),
};