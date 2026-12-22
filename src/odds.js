/** Odds from how the runners do at home and on the other tracks: rows of scores, one row per track. The bank keeps 5%. */
export function odds(rows) {
  const form = rows[0].map((_, i) => rows.reduce((s, row) => s + Math.max(0, row[i]) / Math.max(1, ...row), 0) / rows.length);
  const heat = form.map(f => Math.exp(3 * f)), all = heat.reduce((a, b) => a + b);
  return heat.map(h => Math.min(15, Math.max(1.2, Math.round(0.95 * all / h * 10) / 10)));
}
