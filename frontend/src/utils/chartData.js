/** Pure helpers that turn API data into the shapes the Chart.js components need. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Counts items per calendar month for the last `months` months (oldest first, zero-filled). */
export const monthlyTrend = (items, getDate, months = 6, now = new Date()) => {
  const buckets = [];
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    buckets.push({ key: `${date.getFullYear()}-${date.getMonth()}`, label: `${MONTHS[date.getMonth()]} ${String(date.getFullYear()).slice(2)}`, count: 0 });
  }
  const index = Object.fromEntries(buckets.map((bucket) => [bucket.key, bucket]));
  items.forEach((item) => {
    const value = getDate(item);
    if (!value) return;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return;
    const bucket = index[`${date.getFullYear()}-${date.getMonth()}`];
    if (bucket) bucket.count += 1;
  });
  return { labels: buckets.map((bucket) => bucket.label), values: buckets.map((bucket) => bucket.count) };
};

/** Counts items per calendar day for the last `days` days (oldest first, zero-filled). */
export const dailyTrend = (items, getDate, days = 14, now = new Date()) => {
  const buckets = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    buckets.push({ key: date.toDateString(), label: `${date.getDate()} ${MONTHS[date.getMonth()]}`, count: 0 });
  }
  const index = Object.fromEntries(buckets.map((bucket) => [bucket.key, bucket]));
  items.forEach((item) => {
    const value = getDate(item);
    if (!value) return;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return;
    const bucket = index[new Date(date.getFullYear(), date.getMonth(), date.getDate()).toDateString()];
    if (bucket) bucket.count += 1;
  });
  return { labels: buckets.map((bucket) => bucket.label), values: buckets.map((bucket) => bucket.count) };
};

/** { Career: 4, Travel: 2 } -> { labels: [...], values: [...] } sorted by count, largest first. */
export const categoryBreakdown = (popularCategories = {}) => {
  const entries = Object.entries(popularCategories).sort((a, b) => b[1] - a[1]);
  return { labels: entries.map(([name]) => name), values: entries.map(([, count]) => count) };
};

/** The most-voted boards, for the "option popularity" view on the dashboard. */
export const topBoardsByVotes = (boards, limit = 5) =>
  [...boards].sort((a, b) => (b.totalVotes || 0) - (a.totalVotes || 0)).slice(0, limit)
    .map((board) => ({ label: board.title.length > 28 ? `${board.title.slice(0, 27)}…` : board.title, value: board.totalVotes || 0 }));

/** A relative time such as "5 min ago", falling back to a date for older items. */
export const timeAgo = (value, now = Date.now()) => {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return '';
  const seconds = Math.max(0, Math.round((now - time) / 1000));
  if (seconds < 45) return 'Just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(time).toLocaleDateString();
};
