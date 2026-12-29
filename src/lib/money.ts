/** Currency symbols for the currencies this trip is likely to touch. */
const SYMBOLS: Record<string, string> = {
  // NZ$ so home-currency totals are not mistaken for USD/AUD.
  NZD: 'NZ$',
  AUD: 'A$',
  USD: 'US$',
  EUR: '\u20AC',
  GBP: '\u00A3',
  CHF: 'CHF ',
  CZK: 'K\u010D',
  PLN: 'z\u0142',
  HUF: 'Ft',
  SEK: 'kr',
  NOK: 'kr',
  DKK: 'kr',
  ISK: 'kr',
  BGN: '\u043B\u0432',
  RON: 'lei',
  TRY: '\u20BA',
  ALL: 'L',
  RSD: 'din',
  SGD: 'S$',
  AED: 'AED ',
};

function currencySymbol(code: string): string {
  return SYMBOLS[code] ?? `${code} `;
}

export function formatMoney(amount: number, currency: string): string {
  const symbol = currencySymbol(currency);
  const n = Math.abs(amount).toLocaleString('en-NZ', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? '-' : ''}${symbol}${n}`;
}

export function formatNzd(amount: number): string {
  return formatMoney(amount, 'NZD');
}

/** Compact form for chart axes and tiles, where two decimals are just noise. */
export function formatNzdCompact(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 1000) return `${sign}NZ$${(abs / 1000).toFixed(1)}k`;
  return `${sign}NZ$${Math.round(abs)}`;
}

/**
 * `rateToNzd` is NZD per one unit of the foreign currency. `feePct` is the card's
 * conversion fee for this purchase, added to the mid-market rate; cash, NZD spend
 * and fee-free cards pass 0.
 */
export function convertToNzd(amount: number, rateToNzd: number, feePct = 0): number {
  const converted = amount * rateToNzd;
  return round2(converted * (1 + feePct / 100));
}

/**
 * The fee portion of a stored NZD total. Taken as the difference from the
 * mid-market value so fee and pre-fee amount always add back to `amount_nzd`;
 * rounding the percentage separately could leave them a cent apart.
 */
export function fxFeeNzd(amountNzd: number, amount: number, rateToNzd: number): number {
  return round2(amountNzd - amount * rateToNzd);
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * True when the digits before `index` could be a leading thousands group. `1.234`
 * is 1234, but no notation writes that group as `0` or as nothing, so `0.005`
 * stays a decimal instead of becoming 5.
 */
function looksLikeThousandsGroup(cleaned: string, index: number): boolean {
  const head = cleaned.slice(0, index).replace('-', '');
  return head.length > 0 && !head.startsWith('0');
}

/**
 * A percentage, where a lone comma or dot is always the decimal point.
 * `parseAmount` would read `1.875` as one thousand eight hundred and seventy-five.
 */
export function parsePercent(input: string): number | null {
  const cleaned = input.replace(/[%\s]/g, '').replace(',', '.');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Tolerant of European number formats: `12,50`, `1.234,56`, and `1,234.56`. */
export function parseAmount(input: string): number | null {
  let cleaned = input.replace(/[^0-9.,-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.' || cleaned === ',') return null;

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  if (lastComma >= 0 && lastDot >= 0) {
    // Whichever separator appears last is the decimal; the other is thousands.
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (lastComma >= 0) {
    const commas = cleaned.split(',').length - 1;
    const after = cleaned.length - lastComma - 1;
    // Multiple commas, or a single comma with three trailing digits, are thousands.
    const thousands =
      commas > 1 || (after === 3 && looksLikeThousandsGroup(cleaned, lastComma));
    cleaned = thousands ? cleaned.replace(/,/g, '') : cleaned.replace(',', '.');
  } else if (lastDot >= 0) {
    const dots = cleaned.split('.').length - 1;
    const after = cleaned.length - lastDot - 1;
    // `1.234.567` or `1.234` (exactly three fraction digits) read as thousands.
    // `12.5` / `12.50` / `0.005` keep the decimal point.
    if (dots > 1 || (after === 3 && looksLikeThousandsGroup(cleaned, lastDot))) {
      cleaned = cleaned.replace(/\./g, '');
    }
  }

  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
