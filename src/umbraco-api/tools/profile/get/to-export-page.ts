/**
 * get-profile-export's endpoint returns a bare array with no total, but the
 * SDK's cursor pagination needs a numeric `total`. The tool asks for `take + 1`
 * rows; this trims the probe row and derives a lower-bound total so
 * `nextCursor` appears exactly when another page exists.
 */
export function toExportPage<T>(rows: readonly T[], skip: number, take: number): { items: T[]; total: number } {
  const hasMore = rows.length > take;
  const items = hasMore ? rows.slice(0, take) : [...rows];
  return { items, total: skip + items.length + (hasMore ? 1 : 0) };
}
