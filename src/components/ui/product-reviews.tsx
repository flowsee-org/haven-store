'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Send, ThumbsUp } from 'lucide-react';
import { StarRating } from '@/components/ui/star-rating';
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
        <strong style={{ color: 'var(--ink, #1f2430)' }}>{stats.average.toFixed(1)}</strong>
        <span style={{ color: 'var(--muted, #777b85)', fontWeight: 500 }}>{stats.count} بررسی</span>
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

  useEffect(() => {
    setReviews(getReviews(productSlug));
    setStats(getReviewStats(productSlug));
  }, [productSlug]);

  useEffect(() => {
    if (open) formRef.current?.focus();
  }, [open]);

  const handleAddReview = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError('');
    if (!author.trim() || !title.trim() || !comment.trim()) {
      setSubmitError('نام، عنوان و متن بررسی را کامل کنید.');
      return;
    }
    if (rating < 1 || rating > 5) {
      setSubmitError('امتیاز را انتخاب کنید.');
      return;
    }
    setSubmitting(true);
    try {
      addReview({
        productSlug,
        author: author.trim(),
        rating,
        title: title.trim(),
        comment: comment.trim(),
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
      setSubmitError('ثبت بررسی ناموفق بود. دوباره تلاش کنید.');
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
        <h2 id="reviews-heading">بررسی مشتریان</h2>
        <AverageRatingBadge productSlug={productSlug} />
        <button
          type="button"
          className="write-review"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
        >
          {open ? 'بستن فرم بررسی' : 'نوشتن بررسی'}
        </button>
      </div>

      {open && (
        <div className="review-form" style={{ marginTop: '16px', border: '1px solid var(--line, #e5e7eb)', borderRadius: '10px', padding: '18px', background: 'var(--surface, #fff)' }}>
          <h3 style={{ margin: '0 0 14px', fontSize: '15px', color: 'var(--ink, #1f2430)' }}>بررسی جدید شما</h3>
          <form ref={formRef} onSubmit={handleAddReview} style={{ display: 'grid', gap: '12px' }}>
            <div style={{ display: 'grid', gap: '8px' }}>
              <label style={{ fontSize: '12px', color: 'var(--muted, #777b85)', fontWeight: 500 }}>نام نمایشی</label>
              <input
                autoFocus
                required
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="مثل: سارا محمدی"
                style={{ padding: '9px 11px', borderRadius: '8px', border: '1px solid var(--line, #e5e7eb)', fontSize: '13px', background: 'var(--canvas, #fff)', color: 'var(--text, #4b5160)' }}
              />
            </div>
            <div style={{ display: 'grid', gap: '8px' }}>
              <label style={{ fontSize: '12px', color: 'var(--muted, #777b85)', fontWeight: 500 }}>عنوان بررسی</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثل: پارچه بسیار نرم بود"
                style={{ padding: '9px 11px', borderRadius: '8px', border: '1px solid var(--line, #e5e7eb)', fontSize: '13px', background: 'var(--canvas, #fff)', color: 'var(--text, #4b5160)' }}
              />
            </div>
            <div style={{ display: 'grid', gap: '8px' }}>
              <label style={{ fontSize: '12px', color: 'var(--muted, #777b85)', fontWeight: 500 }}>امتیاز شما (۱ تا ۵)</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {[5, 4, 3, 2, 1].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`امتیاز ${star}`}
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
                    {star}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'grid', gap: '8px' }}>
              <label style={{ fontSize: '12px', color: 'var(--muted, #777b85)', fontWeight: 500 }}>خرید تاییدشده</label>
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
              <label style={{ fontSize: '12px', color: 'var(--muted, #777b85)', fontWeight: 500 }}>متن بررسی</label>
              <textarea
                required
                rows={5}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="نظر خود را درباره کیفیت، تن‌خور و رنگ بنویسید…"
                style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--line, #e5e7eb)', fontSize: '13px', background: 'var(--canvas, #fff)', color: 'var(--text, #4b5160)', resize: 'vertical', minHeight: 110 }}
              />
              <span style={{ fontSize: '11px', color: 'var(--muted, #777b85)' }}>
                تقریبا {estimateReadMinutes(comment)} دقیقه مطالعه برای دیگران
              </span>
            </div>
            {submitError && (
              <div style={{ padding: '9px 11px', borderRadius: '7px', background: 'var(--accent-soft, #fcf0f3)', color: 'var(--accent-strong, #9d1f3e)', fontSize: '11.5px', lineHeight: 1.8 }}>
                {submitError}
              </div>
            )}
            <button
              type="submit"
              className="primary-button"
              disabled={submitting}
              style={{ width: 'fit-content', padding: '10px 20px', fontSize: '13px' }}
            >
              {submitting ? 'در حال ثبت…' : <><Send size={14} /> ثبت بررسی</>}
            </button>
          </form>
        </div>
      )}

      <div className="reviews-list" style={{ marginTop: '22px' }}>
        {reviews.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--muted, #777b85)' }}>
            <p>هنوز بررسی‌ای برای این محصول ثبت نشده است.</p>
            <p style={{ fontSize: '12px', marginTop: '8px' }}>اولین فرد باشید که تجربه خود را به اشتراک بگذارید.</p>
          </div>
        ) : (
          <>
            <div className="reviews-summary" style={{ marginBottom: '16px', fontSize: '12px', color: 'var(--muted, #777b85)', display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
              <span><strong>{stats.count}</strong> بررسی ثبت شده</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                میانگین:
                <StarRating rating={stats.average} size={13} />
                <strong>{stats.average.toFixed(1)} از ۵</strong>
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
                  <span style={{ minWidth: '22px', textAlign: 'right', color: 'var(--text, #4b5160)' }}>{count}</span>
                  <div style={{ flex: 1, height: '6px', background: 'var(--surface-muted, #f7f5f2)', borderRadius: '3px', overflow: 'hidden', margin: '0 10px' }}>
                    <div style={{ height: '100%', background: percent ? 'var(--accent, #bc264b)' : 'transparent', width: `${percent}%` }} />
                  </div>
                  <span style={{ minWidth: '30px', textAlign: 'left', color: 'var(--muted, #777b85)' }}>{percent}%</span>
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
                        <CheckCircle2 size={10} /> خرید تاییدشده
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
                  <span style={{ fontSize: '11px', color: 'var(--muted, #777b85)' }}>{estimateReadMinutes(review.comment)} دقیقه مطالعه</span>
                  <button
                    type="button"
                    onClick={() => handleHelpful(review.id)}
                    aria-label="این بررسی برای من مفید بود"
                    style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: 'var(--accent, #bc264b)', background: 'none', border: 0, cursor: 'pointer', padding: 0 }}
                  >
                    <ThumbsUp size={13} />
                    <span>{review.helpful} مفید</span>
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
