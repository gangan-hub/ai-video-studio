import type { Router } from 'express';
import { asyncRouter } from './wrap.js';
import { all } from '../db.js';

export const billingRouter = asyncRouter();

billingRouter.get('/', (_req, res) => {
  const list = [...all('billing')].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  res.json(list);
});

billingRouter.get('/summary', (_req, res) => {
  const list = all('billing');
  const total = list.reduce((s, b) => s + (b.cost || 0), 0);
  const byCapability: Record<string, { cost: number; count: number; units: number }> = {};
  const byProvider: Record<string, { cost: number; count: number }> = {};
  for (const b of list) {
    const c = (byCapability[b.capability] ||= { cost: 0, count: 0, units: 0 });
    c.cost += b.cost || 0; c.count += 1; c.units += b.units || 0;
    const p = (byProvider[b.provider] ||= { cost: 0, count: 0 });
    p.cost += b.cost || 0; p.count += 1;
  }
  res.json({
    total: +total.toFixed(4),
    count: list.length,
    successCount: list.filter((b) => b.status === 'success').length,
    failedCount: list.filter((b) => b.status === 'failed').length,
    byCapability: Object.fromEntries(Object.entries(byCapability).map(([k, v]) => [k, { ...v, cost: +v.cost.toFixed(4) }])),
    byProvider: Object.fromEntries(Object.entries(byProvider).map(([k, v]) => [k, { ...v, cost: +v.cost.toFixed(4) }])),
  });
});
