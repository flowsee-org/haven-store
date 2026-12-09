/**
 * Localized RFC 7807 Problem Details Error Class for Haven E-Commerce Platform
 *
 * Implements the IETF RFC 7807 specification ("Problem Details for HTTP APIs")
 * with first-class Persian localization for user-facing error messages.
 */

export interface ValidationErrorParam {
  name: string;
  reason: string;
}

export interface ProblemDetailsPayload {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: string;
  instance: string;
  invalidParams?: ValidationErrorParam[];
  timestamp: string;
}

export interface ApiErrorOptions {
  status: number;
  code: string;
  title?: string;
  detail: string;
  instance?: string;
  invalidParams?: ValidationErrorParam[];
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly title: string;
  public readonly detail: string;
  public readonly instance: string;
  public readonly invalidParams?: ValidationErrorParam[];
  public readonly timestamp: string;

  constructor(options: ApiErrorOptions) {
    super(options.detail);
    this.name = 'ApiError';
    this.status = options.status;
    this.code = options.code;
    this.title = options.title || getDefaultTitleForStatus(options.status);
    this.detail = options.detail;
    this.instance = options.instance || '';
    this.invalidParams = options.invalidParams;
    this.timestamp = new Date().toISOString();

    // Maintain proper prototype chain
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  /**
   * Serializes the error into a valid RFC 7807 JSON response payload.
   */
  public toProblemDetails(fallbackInstance?: string): ProblemDetailsPayload {
    const errorSlug = this.code.toLowerCase().replace(/_/g, '-');
    return {
      type: `https://haven.ir/errors/${errorSlug}`,
      title: this.title,
      status: this.status,
      detail: this.detail,
      code: this.code,
      instance: this.instance || fallbackInstance || '',
      invalidParams: this.invalidParams && this.invalidParams.length > 0 ? this.invalidParams : undefined,
      timestamp: this.timestamp,
    };
  }

  // ----------------------------------------------------
  // CONVENIENCE STATIC FACTORY METHODS
  // ----------------------------------------------------

  public static badRequest(
    detail: string = 'درخواست ارسال شده نامعتبر است.',
    code: string = 'BAD_REQUEST',
    invalidParams?: ValidationErrorParam[]
  ): ApiError {
    return new ApiError({
      status: 400,
      code,
      title: 'Bad Request',
      detail,
      invalidParams,
    });
  }

  public static unauthorized(detail: string = 'برای ادامه، اول وارد حسابت شو.'): ApiError {
    return new ApiError({
      status: 401,
      code: 'UNAUTHORIZED',
      title: 'Unauthorized',
      detail,
    });
  }

  public static forbidden(detail: string = 'به این بخش دسترسی نداری.'): ApiError {
    return new ApiError({
      status: 403,
      code: 'FORBIDDEN',
      title: 'Forbidden',
      detail,
    });
  }

  public static notFound(
    detail: string = 'این صفحه یا مورد پیدا نشد. برگرد و از اول بگرد.',
    code: string = 'NOT_FOUND'
  ): ApiError {
    return new ApiError({
      status: 404,
      code,
      title: 'Not Found',
      detail,
    });
  }

  public static conflict(
    detail: string = 'وضعیت این مورد عوض شده است. صفحه را تازه کن و دوباره تلاش کن.',
    code: string = 'CONFLICT'
  ): ApiError {
    return new ApiError({
      status: 409,
      code,
      title: 'Conflict',
      detail,
    });
  }

  public static unprocessableEntity(
    detail: string = 'اطلاعات ارسال‌شده کامل یا درست نیست. فیلدها را بررسی کن.',
    invalidParams?: ValidationErrorParam[],
    code: string = 'VALIDATION_FAILED'
  ): ApiError {
    return new ApiError({
      status: 422,
      code,
      title: 'Unprocessable Entity',
      detail,
      invalidParams,
    });
  }

  public static tooManyRequests(
    detail: string = 'تعداد درخواست‌هایت زیاد شده است. کمی صبر کن و دوباره تلاش کن.'
  ): ApiError {
    return new ApiError({
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      title: 'Too Many Requests',
      detail,
    });
  }

  public static internal(
    detail: string = 'خطای غیرمنتظره‌ای در سرور رخ داد. تیم فنی در حال بررسی است.'
  ): ApiError {
    return new ApiError({
      status: 500,
      code: 'INTERNAL_SERVER_ERROR',
      title: 'Internal Server Error',
      detail,
    });
  }
}

function getDefaultTitleForStatus(status: number): string {
  switch (status) {
    case 400: return 'Bad Request';
    case 401: return 'Unauthorized';
    case 403: return 'Forbidden';
    case 404: return 'Not Found';
    case 409: return 'Conflict';
    case 410: return 'Gone';
    case 422: return 'Unprocessable Entity';
    case 429: return 'Too Many Requests';
    case 500: return 'Internal Server Error';
    case 502: return 'Bad Gateway';
    case 503: return 'Service Unavailable';
    default: return 'HTTP Error';
  }
}
