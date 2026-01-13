// Price detection and parsing

// Currency symbols and codes
const CURRENCY_PATTERNS = {
  USD: {
    symbols: ['$', 'US$', 'USD'],
    decimal: '.',
    thousands: ','
  },
  EUR: {
    symbols: ['€', 'EUR', 'Eur'],
    decimal: ['.', ','], // Both used in different countries
    thousands: [',', '.', ' ']
  },
  GBP: {
    symbols: ['£', 'GBP'],
    decimal: '.',
    thousands: ','
  },
  SEK: {
    symbols: ['kr', 'SEK', ':-'],
    decimal: ',',
    thousands: ' '
  },
  NOK: {
    symbols: ['kr', 'NOK'],
    decimal: ',',
    thousands: ' '
  },
  DKK: {
    symbols: ['kr', 'DKK'],
    decimal: ',',
    thousands: '.'
  },
  CHF: {
    symbols: ['CHF', 'Fr.'],
    decimal: '.',
    thousands: "'"
  },
  CAD: {
    symbols: ['$', 'C$', 'CA$', 'CAD'],
    decimal: '.',
    thousands: ','
  },
  AUD: {
    symbols: ['$', 'A$', 'AU$', 'AUD'],
    decimal: '.',
    thousands: ','
  },
  JPY: {
    symbols: ['¥', '円', 'JPY'],
    decimal: null, // No decimals
    thousands: ','
  },
  CNY: {
    symbols: ['¥', '元', 'CNY', 'RMB'],
    decimal: '.',
    thousands: ','
  },
  PLN: {
    symbols: ['zł', 'PLN'],
    decimal: ',',
    thousands: ' '
  },
  CZK: {
    symbols: ['Kč', 'CZK'],
    decimal: ',',
    thousands: ' '
  },
  HUF: {
    symbols: ['Ft', 'HUF'],
    decimal: ',',
    thousands: ' '
  },
  RUB: {
    symbols: ['₽', 'руб', 'RUB'],
    decimal: ',',
    thousands: ' '
  },
  INR: {
    symbols: ['₹', 'Rs', 'INR'],
    decimal: '.',
    thousands: ','
  },
  BRL: {
    symbols: ['R$', 'BRL'],
    decimal: ',',
    thousands: '.'
  },
  MXN: {
    symbols: ['$', 'MX$', 'MXN'],
    decimal: '.',
    thousands: ','
  }
};

// Build regex pattern for price detection
// Matches prices like: $49.99, 49.99$, €1,234.56, 1.234,56€, 499 kr, SEK 499
function buildPriceRegex() {
  // Number patterns
  const integerPart = '\\d{1,3}(?:[,. \'\\u00A0]?\\d{3})*';
  const decimalPart = '(?:[,.]\\d{1,2})?';
  const number = `(${integerPart}${decimalPart})`;

  // Currency symbols (escape special regex chars)
  const symbols = [
    '\\$', '€', '£', '¥', '₹', '₽', 'zł', 'Kč', 'Ft',
    'kr', 'CHF', 'Fr\\.', 'R\\$',
    'USD', 'EUR', 'GBP', 'SEK', 'NOK', 'DKK', 'CAD', 'AUD', 'JPY', 'CNY',
    'PLN', 'CZK', 'HUF', 'RUB', 'INR', 'BRL', 'MXN',
    'US\\$', 'C\\$', 'CA\\$', 'A\\$', 'AU\\$', 'MX\\$',
    ':-'
  ].join('|');

  // Before number: $ 49.99, €49.99, USD 49.99
  const beforePattern = `(${symbols})\\s*${number}`;

  // After number: 49.99$, 49,99€, 499 kr, 499:-
  const afterPattern = `${number}\\s*(${symbols})`;

  // Combined pattern
  return new RegExp(`(?:${beforePattern}|${afterPattern})`, 'gi');
}

const PRICE_REGEX = buildPriceRegex();

// Parse price string to number
function parsePrice(priceStr, currency = 'USD') {
  if (!priceStr) return null;

  // Remove currency symbols and whitespace
  let cleaned = priceStr.replace(/[^\d,.\s]/g, '').trim();

  if (!cleaned) return null;

  // Determine decimal separator based on currency or pattern
  // If has both . and , check which comes last
  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');

  if (lastDot > -1 && lastComma > -1) {
    // Both present - the one that comes last is decimal
    if (lastDot > lastComma) {
      // 1,234.56 format
      cleaned = cleaned.replace(/,/g, '');
    } else {
      // 1.234,56 format
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    }
  } else if (lastComma > -1) {
    // Only comma - check if it's decimal or thousands
    const afterComma = cleaned.substring(lastComma + 1);
    if (afterComma.length <= 2 && !afterComma.includes(' ')) {
      // Likely decimal: 49,99
      cleaned = cleaned.replace(',', '.');
    } else {
      // Likely thousands: 1,234
      cleaned = cleaned.replace(/,/g, '');
    }
  }

  // Remove spaces and other separators
  cleaned = cleaned.replace(/[\s\u00A0']/g, '');

  const value = parseFloat(cleaned);
  return isNaN(value) ? null : value;
}

// Detect currency from matched string
function detectCurrency(match, userCurrency) {
  const upper = match.toUpperCase();

  // Check for explicit currency codes first
  for (const [code, config] of Object.entries(CURRENCY_PATTERNS)) {
    for (const symbol of config.symbols) {
      if (upper.includes(symbol.toUpperCase())) {
        return code;
      }
    }
  }

  // Fallback to user's currency
  return userCurrency || 'USD';
}

// Find all prices in text
function findPrices(text) {
  const prices = [];
  let match;

  // Reset regex
  PRICE_REGEX.lastIndex = 0;

  while ((match = PRICE_REGEX.exec(text)) !== null) {
    const fullMatch = match[0];
    const index = match.index;

    // Extract number and currency from match groups
    // Groups: (beforeSymbol)? (beforeNumber)? (afterNumber)? (afterSymbol)?
    let numberStr, currencySymbol;

    if (match[1]) {
      // Currency before: $49.99
      currencySymbol = match[1];
      numberStr = match[2];
    } else {
      // Currency after: 49.99$
      numberStr = match[3];
      currencySymbol = match[4];
    }

    const value = parsePrice(numberStr);

    if (value !== null && value > 0) {
      prices.push({
        original: fullMatch,
        value: value,
        currency: detectCurrency(currencySymbol, null),
        index: index,
        length: fullMatch.length
      });
    }
  }

  return prices;
}

// Check if text node should be processed
function shouldProcessNode(node) {
  // Skip if already processed
  if (node.parentElement && node.parentElement.hasAttribute('data-tim-original')) {
    return false;
  }

  // Skip certain elements
  const parent = node.parentElement;
  if (!parent) return false;

  const tagName = parent.tagName.toLowerCase();
  const skipTags = ['script', 'style', 'noscript', 'textarea', 'input', 'select', 'code', 'pre'];

  if (skipTags.includes(tagName)) {
    return false;
  }

  // Skip editable content
  if (parent.isContentEditable) {
    return false;
  }

  // Skip hidden elements
  const style = window.getComputedStyle(parent);
  if (style.display === 'none' || style.visibility === 'hidden') {
    return false;
  }

  return true;
}

// Export
if (typeof window !== 'undefined') {
  window.TimeIsMoney = window.TimeIsMoney || {};
  window.TimeIsMoney.priceParser = {
    CURRENCY_PATTERNS,
    PRICE_REGEX,
    parsePrice,
    detectCurrency,
    findPrices,
    shouldProcessNode
  };
}
