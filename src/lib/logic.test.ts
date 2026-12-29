import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays,
  dateRange,
  daysBetween,
  isValidDate,
  parseLocalDate,
  toLocalDate,
} from './dates.ts';
import { csvEscape } from './csv.ts';
import { convertToNzd, fxFeeNzd, parseAmount, parsePercent, round2 } from './money.ts';

test('toLocalDate does not roll over near midnight', () => {
  assert.equal(toLocalDate(new Date(2027, 0, 14, 23, 59)), '2027-01-14');
  assert.equal(toLocalDate(new Date(2027, 0, 15, 0, 1)), '2027-01-15');
});

test('parseLocalDate avoids the UTC shift that new Date(string) applies', () => {
  const d = parseLocalDate('2027-01-05');
  assert.equal(d.getFullYear(), 2027);
  assert.equal(d.getMonth(), 0);
  assert.equal(d.getDate(), 5);
  // Round trip must be stable regardless of the machine's timezone.
  assert.equal(toLocalDate(d), '2027-01-05');
});

test('addDays crosses month and year boundaries', () => {
  assert.equal(addDays('2027-01-30', 3), '2027-02-02');
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2027-03-05', -6), '2027-02-27');
});

test('addDays handles a leap year', () => {
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2028-02-29', 1), '2028-03-01');
});

test('daysBetween counts whole days', () => {
  assert.equal(daysBetween('2027-01-05', '2027-01-12'), 7);
  assert.equal(daysBetween('2027-01-05', '2027-01-05'), 0);
});

test('dateRange is inclusive at both ends and has no gaps', () => {
  const range = dateRange('2027-01-05', '2027-01-08');
  assert.deepEqual(range, ['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08']);
});

test('isValidDate rejects dates that do not exist', () => {
  assert.equal(isValidDate('2027-01-05'), true);
  assert.equal(isValidDate('2027-02-30'), false);
  assert.equal(isValidDate('2027-13-01'), false);
  assert.equal(isValidDate('27-01-05'), false);
  assert.equal(isValidDate(''), false);
});

test('convertToNzd multiplies by the rate and rounds to cents', () => {
  // 46.80 EUR at 1.9663 NZD per EUR
  assert.equal(convertToNzd(46.8, 1.9663), 92.02);
  assert.equal(convertToNzd(0, 1.9663), 0);
});

test('convertToNzd applies the conversion fee on top of the mid-market rate', () => {
  const mid = convertToNzd(100, 2);
  const withFee = convertToNzd(100, 2, 2.5);
  assert.equal(mid, 200);
  assert.equal(withFee, 205);
});

test('the fee and the pre-fee amount add back to the stored total', () => {
  // A rate and amount where multiplying the percentage out a second time would
  // round the other way and leave the two a cent apart.
  const amount = 46.15;
  const rate = 1.9663;
  const total = convertToNzd(amount, rate, 1.9);
  const fee = fxFeeNzd(total, amount, rate);
  assert.equal(round2(total - fee), round2(amount * rate));
});

test('parseAmount accepts the comma decimal separator used across Europe', () => {
  assert.equal(parseAmount('12,50'), 12.5);
  assert.equal(parseAmount('12.50'), 12.5);
  assert.equal(parseAmount('\u20AC 12.50'), 12.5);
  assert.equal(parseAmount(''), null);
  assert.equal(parseAmount('abc'), null);
});

test('parsePercent reads a lone comma or dot as the decimal point', () => {
  assert.equal(parsePercent('1.875'), 1.875);
  assert.equal(parsePercent('1,875'), 1.875);
  assert.equal(parsePercent('0.8 %'), 0.8);
  assert.equal(parsePercent('0'), 0);
  assert.equal(parsePercent(''), null);
  assert.equal(parsePercent('abc'), null);
});

test('parseAmount handles European and US thousand separators', () => {
  assert.equal(parseAmount('1.234,56'), 1234.56);
  assert.equal(parseAmount('1,234.56'), 1234.56);
  assert.equal(parseAmount('1.234'), 1234);
  assert.equal(parseAmount('1,234'), 1234);
  assert.equal(parseAmount('1.234.567'), 1234567);
  assert.equal(parseAmount('-12,50'), -12.5);
  assert.equal(parseAmount('1,23,456'), 123456);
  assert.equal(parseAmount('1.23.456'), 123456);
});

test('parseAmount does not read a leading zero as a thousands group', () => {
  // The three-trailing-digits rule turned these into whole units: 0.005 came
  // back as 5, overstating the expense by a factor of a thousand.
  assert.equal(parseAmount('0.005'), 0.005);
  assert.equal(parseAmount('0.500'), 0.5);
  assert.equal(parseAmount('0,750'), 0.75);
  assert.equal(parseAmount('.500'), 0.5);
  assert.equal(parseAmount('-0.005'), -0.005);
  // The genuine thousands cases still read as thousands.
  assert.equal(parseAmount('1.500'), 1500);
  assert.equal(parseAmount('12,500'), 12500);
});

test('round2 avoids binary floating point drift', () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(0.1 + 0.2), 0.3);
});

test('csvEscape neutralises text a spreadsheet would run as a formula', () => {
  // A description is free text, and it is opened on someone else's machine.
  assert.equal(csvEscape('=1+1'), "'=1+1");
  assert.equal(csvEscape('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(csvEscape('+41 rail pass'), "'+41 rail pass");
  assert.equal(csvEscape('-VAT refund'), "'-VAT refund");
  // Quoting still applies on top of the guard.
  assert.equal(csvEscape('=A1,"x"'), '"\'=A1,""x"""');
  // Ordinary text is untouched, and numbers stay numeric so a negative amount
  // is not exported as a string.
  assert.equal(csvEscape('Dinner in Trastevere'), 'Dinner in Trastevere');
  assert.equal(csvEscape(-12.5), '-12.5');
  assert.equal(csvEscape(92.02), '92.02');
});
