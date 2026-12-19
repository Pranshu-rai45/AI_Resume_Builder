const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const REPORT_TIMEZONE = 'Asia/Kolkata';

const toIstDate = (date = new Date()) => new Date(date.getTime() + IST_OFFSET_MS);

/**
 * Format a UTC Date as YYYY-MM-DD in Asia/Kolkata.
 */
const getIstDateString = (date = new Date()) => {
  const ist = toIstDate(date);
  return ist.toISOString().slice(0, 10);
};

/**
 * Return the UTC Date corresponding to 00:00:00.000 Asia/Kolkata on the given date's IST day.
 */
const getStartOfIstDayUtc = (date = new Date()) => {
  const ist = toIstDate(date);
  const utcMidnight = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
  return new Date(utcMidnight - IST_OFFSET_MS);
};

/**
 * Return the UTC Date corresponding to 00:00:00.000 Asia/Kolkata on the 1st of the IST month.
 */
const getStartOfIstMonthUtc = (date = new Date()) => {
  const ist = toIstDate(date);
  const utcMonthStart = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1);
  return new Date(utcMonthStart - IST_OFFSET_MS);
};

/**
 * Resolve date range filter ('today', '7d', '30d', '90d', 'year', 'custom') in Asia/Kolkata.
 */
const resolveDateRange = ({ range = '30d', startDate, endDate } = {}) => {
  const now = new Date();
  let start;
  let end = now;

  if (range === 'custom' && startDate && endDate) {
    const parsedStart = new Date(`${startDate}T00:00:00.000+05:30`);
    const parsedEnd = new Date(`${endDate}T23:59:59.999+05:30`);
    if (!Number.isNaN(parsedStart.getTime()) && !Number.isNaN(parsedEnd.getTime()) && parsedStart <= parsedEnd) {
      start = parsedStart;
      end = parsedEnd;
    }
  }

  if (!start) {
    if (range === 'today') {
      start = getStartOfIstDayUtc(now);
    } else if (range === '7d') {
      start = new Date(getStartOfIstDayUtc(now).getTime() - 6 * 24 * 60 * 60 * 1000);
    } else if (range === '90d') {
      start = new Date(getStartOfIstDayUtc(now).getTime() - 89 * 24 * 60 * 60 * 1000);
    } else if (range === 'year') {
      const ist = toIstDate(now);
      start = new Date(Date.UTC(ist.getUTCFullYear(), 0, 1) - IST_OFFSET_MS);
    } else {
      start = new Date(getStartOfIstDayUtc(now).getTime() - 29 * 24 * 60 * 60 * 1000);
    }
  }

  const durationMs = Math.max(end.getTime() - start.getTime(), 24 * 60 * 60 * 1000);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs);

  return { range, start, end, prevStart, prevEnd, timezone: REPORT_TIMEZONE };
};

module.exports = {
  REPORT_TIMEZONE,
  getIstDateString,
  getStartOfIstDayUtc,
  getStartOfIstMonthUtc,
  resolveDateRange
};
