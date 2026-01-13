// Price to time conversion

// Approximate exchange rates (relative to USD)
// These are rough estimates - could be enhanced with API later
const EXCHANGE_RATES = {
  USD: 1.00,
  EUR: 1.08,
  GBP: 1.27,
  SEK: 0.095,
  NOK: 0.092,
  DKK: 0.145,
  CHF: 1.13,
  CAD: 0.74,
  AUD: 0.65,
  JPY: 0.0067,
  CNY: 0.14,
  PLN: 0.25,
  CZK: 0.044,
  HUF: 0.0028,
  RUB: 0.011,
  INR: 0.012,
  BRL: 0.20,
  MXN: 0.058
};

// Convert price to user's currency
function convertCurrency(amount, fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) {
    return amount;
  }

  const fromRate = EXCHANGE_RATES[fromCurrency] || 1;
  const toRate = EXCHANGE_RATES[toCurrency] || 1;

  // Convert to USD first, then to target currency
  const inUSD = amount * fromRate;
  return inUSD / toRate;
}

// Convert price to hours
function priceToHours(price, hourlyRate, priceCurrency, userCurrency) {
  if (!hourlyRate || hourlyRate <= 0) {
    return null;
  }

  // Convert price to user's currency
  const convertedPrice = convertCurrency(price, priceCurrency, userCurrency);

  // Calculate hours
  return convertedPrice / hourlyRate;
}

// Format hours as human-readable time string
function formatTime(hours) {
  if (hours === null || hours === undefined || isNaN(hours)) {
    return null;
  }

  const totalMinutes = Math.round(hours * 60);

  if (totalMinutes < 1) {
    return '<1m';
  }

  if (totalMinutes < 60) {
    return `${totalMinutes}m`;
  }

  const totalHours = hours;

  // Less than a work day (8 hours)
  if (totalHours < 8) {
    const h = Math.floor(totalHours);
    const m = Math.round((totalHours - h) * 60);
    if (m === 0) {
      return `${h}h`;
    }
    return `${h}h ${m}m`;
  }

  // Less than a work week (5 days = 40 hours)
  if (totalHours < 40) {
    const days = Math.floor(totalHours / 8);
    const remainingHours = Math.round(totalHours % 8);
    if (remainingHours === 0) {
      return `${days}d`;
    }
    return `${days}d ${remainingHours}h`;
  }

  // Less than a month (roughly 4 weeks = 160 hours)
  if (totalHours < 160) {
    const weeks = Math.floor(totalHours / 40);
    const remainingDays = Math.round((totalHours % 40) / 8);
    if (remainingDays === 0) {
      return `${weeks}w`;
    }
    return `${weeks}w ${remainingDays}d`;
  }

  // Months (160 hours per month)
  const months = Math.floor(totalHours / 160);
  const remainingWeeks = Math.round((totalHours % 160) / 40);
  if (remainingWeeks === 0) {
    return `${months}mo`;
  }
  return `${months}mo ${remainingWeeks}w`;
}

// Convert price string to time string
function convertPriceToTime(priceValue, priceCurrency, settings) {
  if (!settings.hourlyRate || settings.hourlyRate <= 0) {
    return null;
  }

  const hours = priceToHours(
    priceValue,
    settings.hourlyRate,
    priceCurrency,
    settings.currency
  );

  return formatTime(hours);
}

// Format price range (e.g., "$49 - $99" -> "4h - 8h")
function convertPriceRange(price1, price2, currency, settings) {
  const time1 = convertPriceToTime(price1, currency, settings);
  const time2 = convertPriceToTime(price2, currency, settings);

  if (!time1 || !time2) {
    return null;
  }

  return `${time1} - ${time2}`;
}

// Export
if (typeof window !== 'undefined') {
  window.TimeIsMoney = window.TimeIsMoney || {};
  window.TimeIsMoney.converter = {
    EXCHANGE_RATES,
    convertCurrency,
    priceToHours,
    formatTime,
    convertPriceToTime,
    convertPriceRange
  };
}
