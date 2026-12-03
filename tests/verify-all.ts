/**
 * Haven Milestone 1 Verification Script
 * Validates Iranian utilities, schemas, and error structures.
 */

import { isValidIranianNationalCode, normalizeIranianNationalCode } from '../src/lib/iranian/national-code.ts';
import { isValidIranianMobile, normalizeIranianMobile, canonicalizeIranianMobile } from '../src/lib/iranian/phone-number.ts';
import { formatToman, formatRial, tomanToRial, rialToToman, calculateVat, calculateOrderFinancials, numberToPersianWords } from '../src/lib/iranian/currency.ts';
import { isValidShetabCard, getShetabBankInfo, formatShetabCard } from '../src/lib/iranian/shetab.ts';
import { ApiError } from '../src/lib/errors/api-error.ts';

console.log('================================================================');
console.log('       HAVEN E-COMMERCE PLATFORM — MILESTONE 1 VERIFICATION     ');
console.log('================================================================\n');

let passCount = 0;
let failCount = 0;

function verify(description: string, condition: boolean, extraInfo?: string) {
  if (condition) {
    console.log(`  [PASS] ${description}`);
    passCount++;
  } else {
    console.error(`  [FAIL] ${description} ${extraInfo ? `(${extraInfo})` : ''}`);
    failCount++;
  }
}

// 1. National Code Verification
console.log('1. Iranian National Code (کد ملی) Mod-11 Validation:');
verify('Valid National Code 0084575948 is accepted', isValidIranianNationalCode('0084575948') === true);
verify('Persian digits ۰۰۸۴۵۷۵۹۴۸ are converted and accepted', isValidIranianNationalCode('۰۰۸۴۵۷۵۹۴۸') === true);
verify('Hyphenated code 008-457594-8 is accepted', isValidIranianNationalCode('008-457594-8') === true);
verify('Invalid check digit 0084575949 is rejected', isValidIranianNationalCode('0084575949') === false);
verify('Repeating digits 1111111111 are rejected', isValidIranianNationalCode('1111111111') === false);
verify('Repeating digits 0000000000 are rejected', isValidIranianNationalCode('0000000000') === false);
verify('Padded 8-digit code 84575948 normalizes to 0084575948', normalizeIranianNationalCode('84575948') === '0084575948');

// 2. Mobile Phone Normalization
console.log('\n2. Iranian Mobile Phone Normalization & Operator Detection:');
const mobile1 = normalizeIranianMobile('+989121234567');
verify('Normalizes +989121234567 to 09121234567', mobile1?.national === '09121234567');
verify('Generates correct E.164 +989121234567', mobile1?.e164 === '+989121234567');
verify('Identifies MCI operator', mobile1?.operator === 'MCI');

const mobile2 = normalizeIranianMobile('۰۹۳۵۱۲۳۴۵۶۷');
verify('Converts Persian digits to 09351234567', mobile2?.national === '09351234567');
verify('Identifies Irancell operator', mobile2?.operator === 'IRANCELL');

verify('Rejects landlines (02188776655)', isValidIranianMobile('02188776655') === false);
verify('Canonicalize throws on invalid number', (() => {
  try { canonicalizeIranianMobile('123'); return false; } catch { return true; }
})());

// 3. Currency & Financial Math
console.log('\n3. Currency Conversion, 10% VAT & Financial Math:');
verify('Toman to Rial (150,000 -> 1,500,000)', tomanToRial(150000n) === 1500000n);
verify('Rial to Toman (1,500,000 -> 150,000)', rialToToman(1500000n) === 150000n);
verify('Formats Toman with Persian digits', formatToman(1250000n) === '۱,۲۵۰,۰۰۰ تومان');
verify('Calculates 10% VAT on 100,000 Toman (10,000)', calculateVat(100000n) === 10000n);

const orderCalc = calculateOrderFinancials([
  { unitPriceToman: 100000n, unitDiscountToman: 10000n, quantity: 2 }, // taxable 180,000, vat 18,000
  { unitPriceToman: 50000n, quantity: 1 },                               // taxable 50,000, vat 5,000
  { unitPriceToman: 30000n, quantity: 1, isTaxExempt: true }             // exempt: vat 0
], 15000n, 45000n);
verify('Order Subtotal is 280,000 Toman', orderCalc.subtotalToman === 280000n);
verify('Order VAT is 23,000 Toman (10%)', orderCalc.vatAmountToman === 23000n);
verify('Final Payable is 313,000 Toman', orderCalc.finalPayableToman === 313000n);
verify('Converts 1,250,000 to Persian words', numberToPersianWords(1250000) === 'یک میلیون و دویست و پنجاه هزار');

// 4. Shetab Bank Card Validation & BIN Lookup
console.log('\n4. Shetab 16-Digit Card Validation & Bank BIN Lookup:');
verify('Validates 16-digit Mellat card (6104337812345674)', isValidShetabCard('6104337812345674') === true);
verify('Validates hyphenated card (6104-3378-1234-5674)', isValidShetabCard('6104-3378-1234-5674') === true);
verify('Validates Persian digits card', isValidShetabCard('۶۱۰۴۳۳۷۸۱۲۳۴۵۶۷۴') === true);
verify('Rejects card with invalid check digit', isValidShetabCard('6104337812345675') === false);

const bankInfo = getShetabBankInfo('6104337812345674');
verify('Identifies Bank Mellat (بانک ملت)', bankInfo?.nameFa === 'بانک ملت');

const bluInfo = getShetabBankInfo('8236370012345678');
verify('Identifies BluBank Neobank', bluInfo?.isNeobank === true && bluInfo?.nameFa === 'بلوبانک (سامان)');

verify('Formats card with masking', formatShetabCard('6104337812345674', true) === '۶۱۰۴-۳۳**-****-۵۶۷۴');

// 5. RFC 7807 Problem Details Error Model
console.log('\n5. RFC 7807 Problem Details Error Model:');
const apiErr = ApiError.conflict('موجودی کافی نیست', 'INSUFFICIENT_STOCK');
const problemJson = apiErr.toProblemDetails('/api/v1/orders');
verify('Error status is 409', problemJson.status === 409);
verify('Error type URI is formatted correctly', problemJson.type === 'https://haven.ir/errors/insufficient-stock');
verify('Error detail contains Persian text', problemJson.detail === 'موجودی کافی نیست');
verify('Error instance matches request path', problemJson.instance === '/api/v1/orders');

console.log('\n================================================================');
console.log(`TOTAL CHECKS: ${passCount + failCount} | PASSED: ${passCount} | FAILED: ${failCount}`);
console.log('================================================================\n');

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('ALL VERIFICATION CHECKS PASSED SUCCESSFULLY!\n');
}
