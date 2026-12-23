// Per-process backstop. Use a shared gateway rate limit when running multiple instances.
export function createContactRateLimit({ now = Date.now, maximum = 5, windowMs = 600000 } = {}) {
  const visitors = new Map();
  return (req, res, next) => {
    const time = now();
    for (const [ip, value] of visitors) if (value.reset <= time) visitors.delete(ip);
    const ip = req.ip || req.socket.remoteAddress;
    let visitor = visitors.get(ip);
    if (!visitor) {
      if (visitors.size >= 10000) return res.status(429).json({ success: false, message: 'Please try again later.' });
      visitor = { count: 0, reset: time + windowMs };
      visitors.set(ip, visitor);
    }
    if (++visitor.count > maximum) {
      res.set('Retry-After', String(Math.ceil((visitor.reset - time) / 1000)));
      return res.status(429).json({ success: false, message: 'Please wait before sending another message.' });
    }
    next();
  };
}
