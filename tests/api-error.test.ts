import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../src/lib/errors/api-error.ts';

test('ApiError: instantiates with custom properties and inherits from Error', () => {
  const err = new ApiError({
    status: 409,
    code: 'INSUFFICIENT_STOCK',
    title: 'Insufficient Stock',
    detail: 'موجودی کالای مورد نظر کافی نیست.',
    instance: '/api/v1/orders',
    invalidParams: [{ name: 'variantId', reason: 'تنها ۱ عدد در انبار باقی است.' }],
  });

  assert.equal(err instanceof Error, true);
  assert.equal(err instanceof ApiError, true);
  assert.equal(err.status, 409);
  assert.equal(err.code, 'INSUFFICIENT_STOCK');
  assert.equal(err.title, 'Insufficient Stock');
  assert.equal(err.detail, 'موجودی کالای مورد نظر کافی نیست.');
  assert.equal(err.instance, '/api/v1/orders');
  assert.equal(err.invalidParams?.length, 1);
  assert.equal(err.invalidParams?.[0].name, 'variantId');
  assert.notEqual(err.timestamp, undefined);
});

test('ApiError: toProblemDetails outputs RFC 7807 compliant problem details object', () => {
  const err = new ApiError({
    status: 422,
    code: 'INVALID_NATIONAL_CODE',
    detail: 'کد ملی وارد شده نامعتبر است.',
  });

  const payload = err.toProblemDetails('/api/v1/user/profile');

  assert.equal(payload.type, 'https://haven.ir/errors/invalid-national-code');
  assert.equal(payload.title, 'Unprocessable Entity');
  assert.equal(payload.status, 422);
  assert.equal(payload.detail, 'کد ملی وارد شده نامعتبر است.');
  assert.equal(payload.code, 'INVALID_NATIONAL_CODE');
  assert.equal(payload.instance, '/api/v1/user/profile');
  assert.notEqual(payload.timestamp, undefined);
});

test('ApiError: static factories generate standard localized error instances', () => {
  // 400 Bad Request
  const badReq = ApiError.badRequest('کد تأیید اشتباه است.', 'INVALID_OTP');
  assert.equal(badReq.status, 400);
  assert.equal(badReq.code, 'INVALID_OTP');
  assert.equal(badReq.detail, 'کد تأیید اشتباه است.');

  // 401 Unauthorized
  const unauth = ApiError.unauthorized();
  assert.equal(unauth.status, 401);
  assert.equal(unauth.code, 'UNAUTHORIZED');

  // 403 Forbidden
  const forbidden = ApiError.forbidden();
  assert.equal(forbidden.status, 403);
  assert.equal(forbidden.code, 'FORBIDDEN');

  // 404 Not Found
  const notFound = ApiError.notFound('محصول یافت نشد.', 'PRODUCT_NOT_FOUND');
  assert.equal(notFound.status, 404);
  assert.equal(notFound.code, 'PRODUCT_NOT_FOUND');

  // 409 Conflict
  const conflict = ApiError.conflict('تراکنش قبلاً پردازش شده است.', 'DUPLICATE_PAYMENT');
  assert.equal(conflict.status, 409);
  assert.equal(conflict.code, 'DUPLICATE_PAYMENT');

  // 422 Unprocessable Entity
  const unproc = ApiError.unprocessableEntity('خطای اعتبارسنجی', [
    { name: 'phoneNumber', reason: 'فرمت شماره نامعتبر است.' },
  ]);
  assert.equal(unproc.status, 422);
  assert.equal(unproc.invalidParams?.length, 1);

  // 429 Too Many Requests
  const tooMany = ApiError.tooManyRequests();
  assert.equal(tooMany.status, 429);
  assert.equal(tooMany.code, 'RATE_LIMIT_EXCEEDED');

  // 500 Internal
  const internal = ApiError.internal();
  assert.equal(internal.status, 500);
  assert.equal(internal.code, 'INTERNAL_SERVER_ERROR');
});
