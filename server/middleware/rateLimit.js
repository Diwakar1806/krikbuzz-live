const CLEANUP_INTERVAL_MS = 60_000;

/**
 * Create an in-memory sliding-window rate limiter keyed by authenticated user ID (or IP).
 * Rejects bursts above `max` requests inside `windowMs` with HTTP 429 and Retry-After.
 */
export function createUserRateLimiter({ max = 5, windowMs = 10_000 } = {}) {
  const buckets = new Map();
  const windowSec = Math.max(1, Math.round(windowMs / 1000));

  // Periodically evict idle user keys so memory stays bounded over long uptimes
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of buckets.entries()) {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        buckets.delete(key);
      } else if (recent.length !== timestamps.length) {
        buckets.set(key, recent);
      }
    }
  }, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref?.();

  return (req, res, next) => {
    const key = req.user?.id || req.ip || 'anonymous';
    const now = Date.now();
    const cutoff = now - windowMs;

    const previous = buckets.get(key) || [];
    const recent = previous.filter((ts) => ts > cutoff);

    if (recent.length >= max) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((windowMs - (now - recent[0])) / 1000)
      );
      buckets.set(key, recent);
      res.set('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: `Rate limit exceeded. Max ${max} messages per ${windowSec} seconds.`,
      });
    }

    recent.push(now);
    buckets.set(key, recent);
    return next();
  };
}
