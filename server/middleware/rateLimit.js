// Small in-memory limiter: max `limit` requests per key (the IP by default) per `windowMs`.
export function rateLimit({ limit, windowMs, key = (req) => req.ip, message = 'Too many requests, please try again later' }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const id = key(req);
    const recent = (hits.get(id) || []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) return res.status(429).json({ message });
    recent.push(now);
    hits.set(id, recent);
    if (hits.size > 5000) hits.clear();
    next();
  };
}
