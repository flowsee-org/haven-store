'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Check, CheckCircle2, Plus, Send, Star, ThumbsUp } from '@/components/ui/hugeicons';
import { StarRating } from '@/components/ui/star-rating';
import { focusFirstInvalid, useFieldErrors } from '@/components/ui/form-feedback';
import { toPersianDigits } from '@/lib/iranian/currency';
import {
  addReview,
  estimateReadMinutes,
  getReviewStats,
  getReviews,
  toggleHelpful,
  type ProductReview,
} from '@/lib/reviews';

const EMPTY_STATS = {
  count: 0,
  average: 0,
  distribution: [5, 4, 3, 2, 1].map((star) => ({ star, count: 0, percent: 0 })),
};

/** Compact rating summary beside the product title; opens the reviews panel. */
export function VibeRatingBadge({ productSlug }: { productSlug: string }) {
  // Start with zeros so server HTML matches hydration; fill from storage after mount.
  const [stats, setStats] = useState(EMPTY_STATS);

  useEffect(() => {
    const read = () => setStats(getReviewStats(productSlug));
    read();
    window.addEventListener('haven-reviews', read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener('haven-reviews', read);
      window.removeEventListener('storage', read);
    };
  }, [productSlug]);

  if (stats.count === 0) {
    return (
      <a href="#customer-reviews" className="vk-rating-badge is-empty">
        هنوز نظری ثبت نشده
      </a>
    );
  }

  return (
    <a href="#customer-reviews" className="vk-rating-badge" aria-label="دیدن نظرها">
      <StarRating rating={stats.average} size={14} />
      <strong>{toPersianDigits(stats.average.toFixed(1))}</strong>
      <span>{toPersianDigits(stats.count)} نظر</span>
    </a>
  );
}

/**
 * VibeKit reviews panel: rating summary, distribution bars, review cards and
 * the add-review form. All validation, ordering, helpful counters and
 * localStorage persistence come from the existing reviews library unchanged.
 */
export function VibeProductReviews({ productSlug }: { productSlug: string }) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [open, setOpen] = useState(false);
  const [author, setAuthor] = useState('');
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [verified, setVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const authorRef = useRef<HTMLInputElement>(null);
  const { errors, setAll, clearError } = useFieldErrors<'author' | 'title' | 'comment'>();

  useEffect(() => {
    const read = () => {
      setReviews(getReviews(productSlug));
      setStats(getReviewStats(productSlug));
    };
    read();
    window.addEventListener('haven-reviews', read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener('haven-reviews', read);
      window.removeEventListener('storage', read);
    };
  }, [productSlug]);

  useEffect(() => {
    if (open) authorRef.current?.focus();
  }, [open]);

  const handleAddReview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setSubmitError('');

    const next: Partial<Record<'author' | 'title' | 'comment', string>> = {};
    const cleanAuthor = author.trim();
    const cleanTitle = title.trim();
    const cleanComment = comment.trim();

    if (!cleanAuthor) next.author = 'نام نمایشی را وارد کن.';
    else if (cleanAuthor.length < 2) next.author = 'نام نمایشی باید دست‌کم ۲ حرف باشد.';

    if (!cleanTitle) next.title = 'عنوان نظر را وارد کن.';
    else if (cleanTitle.length < 3) next.title = 'عنوان نظر خیلی کوتاه است.';

    if (!cleanComment) next.comment = 'متن نظر را بنویس.';
    else if (cleanComment.length < 10) next.comment = 'متن نظر باید دست‌کم ۱۰ حرف باشد.';

    if (Object.keys(next).length > 0) {
      setAll(next);
      focusFirstInvalid(form);
      return;
    }

    if (rating < 1 || rating > 5) {
      setSubmitError('امتیازت را انتخاب کن.');
      return;
    }

    setAll({});
    setSubmitting(true);
    try {
      addReview({
        productSlug,
        author: cleanAuthor,
        rating,
        title: cleanTitle,
        comment: cleanComment,
        verifiedPurchase: verified,
      });
      setOpen(false);
      setAuthor('');
      setTitle('');
      setComment('');
      setRating(5);
      setHoverRating(null);
      setVerified(false);
      setReviews(getReviews(productSlug));
      setStats(getReviewStats(productSlug));
    } catch {
      setSubmitError('نظرت ثبت نشد. دوباره تلاش کن.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHelpful = (id: string) => {
    toggleHelpful(id);
    setReviews(getReviews(productSlug));
  };

  const shownRating = hoverRating ?? rating;

  return (
    <section className="vk-reviews" id="customer-reviews" aria-labelledby="reviews-heading">
      <header className="vk-reviews-head">
        <div className="vk-reviews-head-copy">
          <span className="vk-kicker">تجربه خریداران</span>
          <h2 id="reviews-heading">نظر مشتریان</h2>
          <p>تجربه‌ات از جنس پارچه، سایز و تن‌خور را با بقیه در میان بگذار.</p>
        </div>

        <div className="vk-reviews-head-side">
          {stats.count > 0 ? (
            <div className="vk-reviews-head-score">
              <strong>{toPersianDigits(stats.average.toFixed(1))}</strong>
              <div>
                <StarRating rating={stats.average} size={14} />
                <span>{toPersianDigits(stats.count)} نظر ثبت شده</span>
              </div>
            </div>
          ) : null}
          <button
            type="button"
            className={`vk-pill ${open ? 'vk-pill--glass' : 'vk-pill--solid'}`}
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
          >
            {open ? (
              'بستن فرم نظر'
            ) : (
              <>
                <Plus size={15} aria-hidden="true" /> نوشتن نظر
              </>
            )}
          </button>
        </div>
      </header>

      {open ? (
        <div className="vk-review-form-card">
          <h3>نظر جدیدت</h3>
          <p>صادقانه بنویس تا انتخاب برای بقیه راحت‌تر شود.</p>
          <form ref={formRef} className="vk-review-form" onSubmit={handleAddReview} noValidate>
            <div className="vk-review-grid-2">
              <div className="vk-review-field">
                <label htmlFor="review-author">نام نمایشی</label>
                <input
                  ref={authorRef}
                  id="review-author"
                  className="vk-review-input"
                  value={author}
                  onChange={(event) => {
                    setAuthor(event.target.value);
                    clearError('author');
                  }}
                  placeholder="مثلاً: سارا محمدی"
                  aria-invalid={Boolean(errors.author) || undefined}
                  aria-describedby={errors.author ? 'review-author-error' : undefined}
                />
                {errors.author ? (
                  <span id="review-author-error" className="vk-review-error" role="alert">
                    <AlertCircle size={12} aria-hidden="true" /> {errors.author}
                  </span>
                ) : null}
              </div>

              <div className="vk-review-field">
                <label htmlFor="review-title">عنوان نظر</label>
                <input
                  id="review-title"
                  className="vk-review-input"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    clearError('title');
                  }}
                  placeholder="مثلاً: پارچه خیلی نرم بود"
                  aria-invalid={Boolean(errors.title) || undefined}
                  aria-describedby={errors.title ? 'review-title-error' : undefined}
                />
                {errors.title ? (
                  <span id="review-title-error" className="vk-review-error" role="alert">
                    <AlertCircle size={12} aria-hidden="true" /> {errors.title}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="vk-review-field">
              <label id="review-rating-label">امتیازت (۱ تا ۵)</label>
              <div
                className="vk-review-rating-row"
                role="radiogroup"
                aria-labelledby="review-rating-label"
                onMouseLeave={() => setHoverRating(null)}
              >
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={rating === value}
                    aria-label={`${toPersianDigits(value)} ستاره`}
                    className={`vk-star-btn${value <= shownRating ? ' is-on' : ''}`}
                    onMouseEnter={() => setHoverRating(value)}
                    onFocus={() => setHoverRating(value)}
                    onBlur={() => setHoverRating(null)}
                    onClick={() => setRating(value)}
                  >
                    <Star size={20} aria-hidden="true" />
                  </button>
                ))}
                <span>{toPersianDigits(rating)} از ۵</span>
              </div>
            </div>

            <div className="vk-review-check-row">
              <button
                type="button"
                role="checkbox"
                aria-checked={verified}
                className="vk-review-check"
                onClick={() => setVerified((value) => !value)}
              >
                <span className="vk-review-check-box" aria-hidden="true">
                  {verified ? <Check size={13} /> : null}
                </span>
                <span>من این محصول را خریداری کرده‌ام</span>
              </button>
            </div>

            <div className="vk-review-field">
              <label htmlFor="review-comment">متن نظر</label>
              <textarea
                id="review-comment"
                className="vk-review-textarea"
                rows={5}
                value={comment}
                onChange={(event) => {
                  setComment(event.target.value);
                  clearError('comment');
                }}
                placeholder="درباره کیفیت، تن‌خور و رنگش بنویس…"
                aria-invalid={Boolean(errors.comment) || undefined}
                aria-describedby={errors.comment ? 'review-comment-error review-comment-hint' : 'review-comment-hint'}
              />
              {errors.comment ? (
                <span id="review-comment-error" className="vk-review-error" role="alert">
                  <AlertCircle size={12} aria-hidden="true" /> {errors.comment}
                </span>
              ) : null}
              <span id="review-comment-hint" className="vk-review-hint">
                خواندنش حدوداً {toPersianDigits(estimateReadMinutes(comment))} دقیقه وقت می‌برد.
              </span>
            </div>

            {submitError ? (
              <div className="vk-review-alert" role="alert">
                <AlertCircle size={15} aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            ) : null}

            <div className="vk-review-actions">
              <button type="submit" className="vk-pill vk-pill--solid vk-review-submit" disabled={submitting}>
                <Send size={14} aria-hidden="true" />
                {submitting ? 'در حال ثبت…' : 'ثبت نظر'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {reviews.length === 0 ? (
        <div className="vk-reviews-empty">
          <span className="vk-reviews-empty-icon">
            <Star size={22} aria-hidden="true" />
          </span>
          <h3>هنوز نظری برای این محصول ثبت نشده</h3>
          <p>اولین نفری باش که تجربه‌اش را می‌گوید.</p>
          {!open ? (
            <button type="button" className="vk-pill vk-pill--solid" onClick={() => setOpen(true)}>
              <Plus size={15} aria-hidden="true" /> نوشتن اولین نظر
            </button>
          ) : null}
        </div>
      ) : (
        <div className="vk-reviews-layout">
          <aside className="vk-reviews-summary" aria-label="خلاصه امتیازها">
            <span className="vk-kicker">امتیاز کلی</span>
            <div className="vk-reviews-score">
              <strong>{toPersianDigits(stats.average.toFixed(1))}</strong>
              <span>از ۵</span>
            </div>
            <StarRating rating={stats.average} size={16} />
            <p>{toPersianDigits(stats.count)} نظر ثبت شده</p>

            <div className="vk-review-dist">
              {stats.distribution.map(({ star, count, percent }) => (
                <div key={star} className="vk-review-dist-row">
                  <span className="vk-review-dist-star">
                    {toPersianDigits(star)} <Star size={11} aria-hidden="true" />
                  </span>
                  <div
                    className="vk-review-bar"
                    role="img"
                    aria-label={`${toPersianDigits(percent)} درصد امتیاز ${toPersianDigits(star)} ستاره`}
                  >
                    <span style={{ width: `${percent}%` }} />
                  </div>
                  <span className="vk-review-dist-count">{toPersianDigits(count)}</span>
                </div>
              ))}
            </div>
          </aside>

          <div className="vk-reviews-list">
            {reviews.map((review) => (
              <article key={review.id} className="vk-review-card">
                <div className="vk-review-top">
                  <div className="vk-review-author">
                    <span className="vk-review-avatar" aria-hidden="true">
                      {review.author.trim().charAt(0) || 'ه'}
                    </span>
                    <div className="vk-review-author-copy">
                      <strong>{review.author}</strong>
                      {review.verifiedPurchase ? (
                        <span className="vk-review-verified">
                          <CheckCircle2 size={11} aria-hidden="true" /> خرید تأییدشده
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <time className="vk-review-date" dateTime={review.date}>
                    {new Date(review.date).toLocaleDateString('fa-IR', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </time>
                </div>

                <div className="vk-review-stars-row">
                  <StarRating rating={review.rating} size={13} />
                  <span className="vk-review-title">{review.title}</span>
                </div>

                <p className="vk-review-comment">{review.comment}</p>

                <div className="vk-review-foot">
                  <span className="vk-review-read">
                    {toPersianDigits(estimateReadMinutes(review.comment))} دقیقه مطالعه
                  </span>
                  <button
                    type="button"
                    className="vk-helpful-btn"
                    aria-label="این نظر برای من مفید بود"
                    onClick={() => handleHelpful(review.id)}
                  >
                    <ThumbsUp size={13} aria-hidden="true" />
                    <span>{toPersianDigits(review.helpful)} مفید</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
