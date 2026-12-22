const CLEANUP_INTERVAL_MS = 60_000;

/**
 * Create an in-memory sliding-window rate limiter keyed by authenticated user ID (or IP).
 * Rejects bursts above `max` requests inside `windowMs` with HTTP 429 and Retry-After.
 */
export function createUserRateLimiter({
  max = 5,
  windowMs = 10_000,
  label = 'messages',
  maxKeys = 10_000,
} = {}) {
  const buckets = new Map();

  function sweepExpired(cutoff) {
    for (const [key, timestamps] of buckets.entries()) {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        buckets.delete(key);
      } else if (recent.length !== timestamps.length) {
        buckets.set(key, recent);
      }
    }
  }

  // Periodically evict idle user keys so memory stays bounded over long uptimes
  const cleanupTimer = setInterval(() => {
    sweepExpired(Date.now() - windowMs);
  }, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref?.();

  return (req, res, next) => {
    const key = req.user?.id || req.ip || 'anonymous';
    const now = Date.now();
    const cutoff = now - windowMs;

    // Guard against unbounded Map growth from high-cardinality traffic spikes between sweeps
    if (!buckets.has(key) && buckets.size >= maxKeys) {
      sweepExpired(cutoff);
      while (buckets.size >= maxKeys) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey === undefined) break;
        buckets.delete(oldestKey);
      }
    }

    const previous = buckets.get(key) || [];
    const recent = previous.filter((ts) => ts > cutoff);

    if (recent.length >= max) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((windowMs - (now - recent[0])) / 1000)
      );
      // Re-insert so Map iteration stays strictly ordered from LRU to most-recently-used
      buckets.delete(key);
      buckets.set(key, recent);
      res.set('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: `Too many ${label}. Please wait ${retryAfterSec}s before trying again.`,
      });
    }

    recent.push(now);
    // Re-insert so Map iteration stays ordered from least-recently-used to newest
    buckets.delete(key);
    buckets.set(key, recent);
    return next();
  };
}
