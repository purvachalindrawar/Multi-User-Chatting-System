const WINDOW = 10; // seconds
const MAX_HITS = 50;
const hits = new Map(); // ip -> number[] timestamps

export function rate_limit(ip) {
  const now = Date.now() / 1000;
  const arr = hits.get(ip) || [];
  while (arr.length && now - arr[0] > WINDOW) arr.shift();
  if (arr.length >= MAX_HITS) {
    const err = new Error('Rate limited');
    err.status = 429;
    throw err;
  }
  arr.push(now);
  hits.set(ip, arr);
}
