'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Send, ThumbsUp } from 'lucide-react';
import { StarRating } from '@/components/ui/star-rating';
import { FieldError, FormAlert, focusFirstInvalid, useFieldErrors } from '@/components/ui/form-feedback';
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

export function AverageRatingBadge({ productSlug }: { productSlug: string }) {
  // Start with zeros so server HTML matches the hydration render; fill from localStorage after mount.
  const [stats, setStats] = useState(EMPTY_STATS);
  useEffect(() => {
    const read = () => setStats(getReviewStats(productSlug));
    read();
    // Re-read when a review is added anywhere (same tab or another tab).
    window.addEventListener('haven-reviews', read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener('haven-reviews', read);
      window.removeEventListener('storage', read);
    };
  }, [productSlug]);
  return (
    <div className="flex items-center gap-7" style={{ fontSize: '12.5px' }}>
      <StarRating rating={stats.average} size={15} className="flex-shrink-0" />
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '7px' }}>
        <strong style={{ color: 'var(--ink, #1f2430)' }}>{toPersianDigits(stats.average.toFixed(1))}</strong>
        <span style={{ color: 'var(--muted, #777b85)', fontWeight: 500 }}>{toPersianDigits(stats.count)} نظر</span>
      </div>
    </div>
  );
}

export function ProductReviews({ productSlug }: { productSlug: string }) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [open, setOpen] = useState(false);
  const [author, setAuthor] = useState('');
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [rating, setRating] = useState(5);
  const [verified, setVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const { errors, setAll, clearError } = useFieldErrors<'author' | 'title' | 'comment'>();

  useEffect(() => {
    setReviews(getReviews(productSlug));
    setStats(getReviewStats(productSlug));
  }, [productSlug]);

  useEffect(() => {
    if (open) formRef.current?.focus();
  }, [open]);

  const handleAddReview = (event: React.FormEvent<HTMLFormElement>) => {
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

  return (
    <section className="reviews-panel" id="customer-reviews" style={{ marginTop: '40px' }}>
      <div className="reviews-header">
        <h2 id="reviews-heading">نظر مشتریان</h2>
        <AverageRatingBadge productSlug={productSlug} />
        <button
          type="button"
          className="write-review"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
        >
          {open ? 'بستن فرم نظر' : 'نوشتن نظر'}
        </button>
      </div>

      {open && (
        <div className="review-form" style={{ marginTop: '16px', border: '1px solid var(--line, #e5e7eb)', borderRadius: '10px', padding: '18px', background: 'var(--surface, #fff)' }}>
          <h3 style={{ margin: '0 0 14px', fontSize: '15px', color: 'var(--ink, #1f2430)' }}>نظر جدیدت</h3>
          <form ref={formRef} onSubmit={handleAddReview} style={{ display: 'grid', gap: '12px' }} noValidate>
            <div style={{ display: 'grid', gap: '8px' }}>
              <label htmlFor="review-author" style={{ fontSize: '12px', color: 'var(--muted, #777b85)', fontWeight: 500 }}>نام نمایشی</label>
              <input
                id="review-author"
                autoFocus
                value={author}
                onChange={(e) => {
                  setAuthor(e.target.value);
                  clearError('author');
                }}
                placeholder="مثلاً: سارا محمدی"
                aria-invalid={Boolean(errors.author) || undefined}
                aria-describedby={errors.author ? 'review-author-error' : undefined}
                style={{ padding: '9px 11px', borderRadius: '6px', border: '1px solid var(--line, #e5e7eb)', fontSize: '13px', background: 'var(--canvas, #fff)', color: 'var(--text, #4b5160)' }}
              />
              <FieldError id="review-author-error">{errors.author}</FieldError>
            </div>
            <div style={{ display: 'grid', gap: '8px' }}>
              <label htmlFor="review-title" style={{ fontSize: '12px', color: 'var(--muted, #777b85)', fontWeight: 500 }}>عنوان نظر</label>
              <input
                id="review-title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  clearError('title');
                }}
                placeholder="مثلاً: پارچه خیلی نرم بود"
                aria-invalid={Boolean(errors.title) || undefined}
                aria-describedby={errors.title ? 'review-title-error' : undefined}
                style={{ padding: '9px 11px', borderRadius: '6px', border: '1px solid var(--line, #e5e7eb)', fontSize: '13px', background: 'var(--canvas, #fff)', color: 'var(--text, #4b5160)' }}
              />
              <FieldError id="review-title-error">{errors.title}</FieldError>
            </div>
            <div style={{ display: 'grid', gap: '8px' }}>
              <label style={{ fontSize: '12px', color: 'var(--muted, #777b85)', fontWeight: 500 }}>امتیازت (۱ تا ۵)</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {[5, 4, 3, 2, 1].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`امتیاز ${toPersianDigits(star)}`}
                    aria-pressed={rating === star}
                    onClick={() => setRating(star)}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '8px',
                      border: `1px solid ${rating === star ? 'var(--accent, #bc264b)' : 'var(--line, #e5e7eb)'}`,
                      background: rating === star ? 'var(--accent-soft, #fcf0f3)' : 'transparent',
                      color: rating === star ? 'var(--accent, #bc264b)' : 'var(--text, #4b5160)',
                      fontSize: 18,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {toPersianDigits(star)}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'grid', gap: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text, #4b5160)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={verified}
                  onChange={(e) => setVerified(e.target.checked)}
                  style={{ accentColor: 'var(--accent, #bc264b)' }}
                />
                من این محصول را خریداری کرده‌ام
              </label>
            </div>
            <div style={{ display: 'grid', gap: '8px' }}>
              <label htmlFor="review-comment" style={{ fontSize: '12px', color: 'var(--muted, #777b85)', fontWeight: 500 }}>متن نظر</label>
              <textarea
                id="review-comment"
                rows={5}
                value={comment}
                onChange={(e) => {
                  setComment(e.target.value);
                  clearError('comment');
                }}
                placeholder="درباره کیفیت، تن‌خور و رنگش بنویس…"
                aria-invalid={Boolean(errors.comment) || undefined}
                aria-describedby={errors.comment ? 'review-comment-error' : undefined}
                style={{ padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line, #e5e7eb)', fontSize: '13px', background: 'var(--canvas, #fff)', color: 'var(--text, #4b5160)', resize: 'vertical', minHeight: 110 }}
              />
              <FieldError id="review-comment-error">{errors.comment}</FieldError>
              <span style={{ fontSize: '11px', color: 'var(--muted, #777b85)' }}>
                خواندنش حدوداً {toPersianDigits(estimateReadMinutes(comment))} دقیقه وقت می‌برد.
              </span>
            </div>
            <FormAlert>{submitError}</FormAlert>
            <button
              type="submit"
              className="primary-button"
              disabled={submitting}
              style={{ width: 'fit-content', padding: '10px 20px', fontSize: '13px' }}
            >
              {submitting ? 'در حال ثبت…' : <><Send size={14} /> ثبت نظر</>}
            </button>
          </form>
        </div>
      )}

      <div className="reviews-list" style={{ marginTop: '22px' }}>
        {reviews.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--muted, #777b85)' }}>
            <p>هنوز نظری برای این محصول ثبت نشده.</p>
            <p style={{ fontSize: '12px', marginTop: '8px' }}>اولین نفری باش که تجربه‌اش را می‌گوید.</p>
          </div>
        ) : (
          <>
            <div className="reviews-summary" style={{ marginBottom: '16px', fontSize: '12px', color: 'var(--muted, #777b85)', display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
              <span><strong>{toPersianDigits(stats.count)}</strong> نظر ثبت شده</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                میانگین امتیاز:
                <StarRating rating={stats.average} size={13} />
                <strong>{toPersianDigits(stats.average.toFixed(1))} از ۵</strong>
              </span>
            </div>
            <div className="star-distribution" style={{ marginBottom: '18px', fontSize: '12px' }}>
              {stats.distribution.map(({ star, count, percent }) => (
                <div key={star} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '5px' }}>
                  <div style={{ display: 'flex', gap: '2px' }}>
                    {[...Array(5)].map((_, i) => (
                      <span key={i} style={{ fontSize: '11px', color: i < star ? 'var(--accent-strong, #9d1f3e)' : '#e2e2e2' }}>{'★'}</span>
                    ))}
                  </div>
                  <span style={{ minWidth: '22px', textAlign: 'right', color: 'var(--text, #4b5160)' }}>{toPersianDigits(count)}</span>
                  <div style={{ flex: 1, height: '6px', background: 'var(--surface-muted, #f7f5f2)', borderRadius: '3px', overflow: 'hidden', margin: '0 10px' }}>
                    <div style={{ height: '100%', background: percent ? 'var(--accent, #bc264b)' : 'transparent', width: `${percent}%` }} />
                  </div>
                  <span style={{ minWidth: '30px', textAlign: 'left', color: 'var(--muted, #777b85)' }}>{toPersianDigits(percent)}٪</span>
                </div>
              ))}
            </div>
            {reviews.map((review) => (
              <article key={review.id} className="review-item" style={{ borderBottom: '1px solid var(--line, #e5e7eb)', padding: '16px 0', fontSize: '13px', lineHeight: 1.85 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', marginBottom: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                    <strong style={{ color: 'var(--ink, #1f2430)', fontSize: '13px' }}>{review.author}</strong>
                    {review.verifiedPurchase && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px', background: 'var(--accent-soft, #fcf0f3)', color: 'var(--accent-strong, #9d1f3e)', padding: '2px 8px', borderRadius: '10px' }}>
                        <CheckCircle2 size={10} /> خرید تأییدشده
                      </span>
                    )}
                  </div>
                  <time style={{ fontSize: '11px', color: 'var(--muted, #777b85)' }}>
                    {new Date(review.date).toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </time>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
                  <StarRating rating={review.rating} size={14} className="flex-shrink-0" />
                  <span style={{ fontSize: '12px', color: 'var(--muted, #777b85)', fontWeight: 500, whiteSpace: 'nowrap' }}>{review.title}</span>
                </div>
                <p style={{ margin: '0 0 10px', color: 'var(--text, #4b5160)' }}>{review.comment}</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--muted, #777b85)' }}>{toPersianDigits(estimateReadMinutes(review.comment))} دقیقه مطالعه</span>
                  <button
                    type="button"
                    onClick={() => handleHelpful(review.id)}
                    aria-label="این نظر برای من مفید بود"
                    style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: 'var(--accent, #bc264b)', background: 'none', border: 0, cursor: 'pointer', padding: 0 }}
                  >
                    <ThumbsUp size={13} />
                    <span>{toPersianDigits(review.helpful)} مفید</span>
                  </button>
                </div>
              </article>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
