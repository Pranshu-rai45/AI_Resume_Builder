const Analytics = require('../models/Analytics');

/**
 * Fire-and-forget analytics event recorder so non-critical logging
 * never adds database round-trip latency to user-facing API responses.
 */
const trackEvent = (userId, event, metadata = {}) => {
  if (!userId || !event) return;
  setImmediate(() => {
    Analytics.create({ user: userId, event, metadata }).catch((err) => {
      if (process.env.NODE_ENV === 'development') {
        console.warn(`[Analytics Warning] Failed to record '${event}':`, err.message);
      }
    });
  });
};

module.exports = { trackEvent };
