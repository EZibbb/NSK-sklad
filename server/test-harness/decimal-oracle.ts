export type DecimalRoundingMode = 'DOWN' | 'UP' | 'HALF_UP' | 'HALF_EVEN';

function factor(scale: number): bigint {
  if (!Number.isInteger(scale) || scale < 0 || scale > 18) throw new Error('Decimal scale must be an integer from 0 to 18');
  return 10n ** BigInt(scale);
}

function roundedRatio(numerator: bigint, denominator: bigint, mode: DecimalRoundingMode): bigint {
  if (denominator === 0n) throw new Error('Decimal division by zero');
  const negative = (numerator < 0n) !== (denominator < 0n);
  const absoluteNumerator = numerator < 0n ? -numerator : numerator;
  const absoluteDenominator = denominator < 0n ? -denominator : denominator;
  const quotient = absoluteNumerator / absoluteDenominator;
  const remainder = absoluteNumerator % absoluteDenominator;
  let increment = false;
  if (remainder !== 0n) {
    if (mode === 'UP') increment = true;
    if (mode === 'HALF_UP') increment = remainder * 2n >= absoluteDenominator;
    if (mode === 'HALF_EVEN') {
      const twice = remainder * 2n;
      increment = twice > absoluteDenominator || (twice === absoluteDenominator && quotient % 2n === 1n);
    }
    if (mode !== 'DOWN' && mode !== 'UP' && mode !== 'HALF_UP' && mode !== 'HALF_EVEN') {
      throw new Error('Unsupported decimal rounding mode');
    }
  }
  const rounded = quotient + (increment ? 1n : 0n);
  return negative ? -rounded : rounded;
}

/** Parse a base-10 decimal into a fixed-scale integer; rounding policy is always explicit. */
export function toScaledInteger(value: string, scale: number, roundingMode: DecimalRoundingMode): bigint {
  const unit = factor(scale);
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) throw new Error('Invalid base-10 decimal string');
  const negative = match[1] === '-';
  const whole = match[2];
  const fraction = match[3] || '';
  const digits = BigInt(whole + fraction);
  const signed = negative ? -digits : digits;
  if (fraction.length <= scale) return signed * (unit / (10n ** BigInt(fraction.length)));
  return roundedRatio(signed, 10n ** BigInt(fraction.length - scale), roundingMode);
}

export function fromScaledInteger(value: bigint, scale: number): string {
  const unit = factor(scale);
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / unit;
  if (scale === 0) return (negative ? '-' : '') + whole.toString();
  const fraction = (absolute % unit).toString().padStart(scale, '0');
  return (negative ? '-' : '') + whole.toString() + '.' + fraction;
}

export function multiplyScaled(left: bigint, right: bigint, scale: number, roundingMode: DecimalRoundingMode): bigint {
  return roundedRatio(left * right, factor(scale), roundingMode);
}

export function divideScaled(dividend: bigint, divisor: bigint, scale: number, roundingMode: DecimalRoundingMode): bigint {
  return roundedRatio(dividend * factor(scale), divisor, roundingMode);
}

export function applyPercentScaled(amount: bigint, percentage: bigint, scale: number, roundingMode: DecimalRoundingMode): bigint {
  return roundedRatio(amount * percentage, 100n * factor(scale), roundingMode);
}
