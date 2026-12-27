'use client';

import { useCallback, useRef } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Nfc } from '@/components/ui/hugeicons';

const CARD_SPRING = { stiffness: 180, damping: 22, mass: 0.72 };

export function BluBankCard() {
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, CARD_SPRING);
  const springY = useSpring(pointerY, CARD_SPRING);
  const glareRef = useRef<HTMLDivElement>(null);
  const rotateX = useTransform(springY, [-1, 1], [13, -13]);
  const rotateY = useTransform(springX, [-1, 1], [-16, 16]);
  const reduceMotion = useReducedMotion();

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion || event.pointerType === 'touch') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
    pointerX.set((x - 0.5) * 2);
    pointerY.set((y - 0.5) * 2);
    if (glareRef.current) {
      glareRef.current.style.setProperty('--glare-x', `${x * 100}%`);
      glareRef.current.style.setProperty('--glare-y', `${y * 100}%`);
      glareRef.current.style.opacity = '0.92';
    }
  }, [pointerX, pointerY, reduceMotion]);

  const resetTilt = useCallback(() => {
    pointerX.set(0);
    pointerY.set(0);
    if (glareRef.current) glareRef.current.style.opacity = '0';
  }, [pointerX, pointerY]);

  return (
    <figure className="blubank-card-figure">
      <div
        className="blubank-card-scene"
        onPointerMove={handlePointerMove}
        onPointerLeave={resetTilt}
      >
        <motion.div
          className="blubank-card"
          style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
          role="img"
          aria-label="نمونه کارت بلوبانک شتاب، شماره ۶۲۱۹ ۸۶۱۹ و ادامه شماره پوشانده‌شده"
        >
          <div className="blubank-card-orbit" aria-hidden="true" />
          <div ref={glareRef} className="blubank-card-glare" aria-hidden="true" />
          <div className="blubank-card-rim" aria-hidden="true" />

          <div className="blubank-card-content">
            <header className="blubank-card-top">
              <div className="blubank-brand">
                <span className="blubank-brand-mark" aria-hidden="true"><i /><i /><b /></span>
                <span className="blubank-brand-name">Blu<span>Bank</span></span>
              </div>
              <span className="blubank-shetab-badge">
                <span className="shetab-mark" aria-hidden="true"><i /><i /><i /></span>
                <span>شتاب</span>
              </span>
            </header>

            <div className="blubank-card-middle">
              <div className="blubank-chip-row">
                <div className="blubank-chip" aria-hidden="true"><span /></div>
                <Nfc className="blubank-contactless" aria-hidden="true" />
              </div>
              <div className="blubank-card-number" dir="ltr">
                <span>6219-8619</span><span className="blubank-mask">•••• ••••</span>
              </div>
            </div>

            <footer className="blubank-card-bottom">
              <div>
                <span className="blubank-card-label">CARD HOLDER</span>
                <strong>BLU CUSTOMER</strong>
              </div>
              <div className="blubank-validity">
                <span className="blubank-card-label">VALID THRU</span>
                <strong>•• / ••</strong>
              </div>
              <span className="blubank-sample-mark">SAMPLE</span>
            </footer>
          </div>
        </motion.div>
      </div>
      <figcaption>کارت نمونهٔ شتاب · برای پرداخت، شمارهٔ کارت خودت را وارد کن.</figcaption>

      <style jsx>{`
        .blubank-card-figure {
          width: min(100%, 430px);
          margin: 1px auto 2px;
        }
        .blubank-card-scene {
          width: 100%;
          perspective: 1050px;
          perspective-origin: 50% 45%;
          touch-action: pan-y;
        }
        .blubank-card {
          position: relative;
          isolation: isolate;
          width: 100%;
          aspect-ratio: 1.586 / 1;
          overflow: hidden;
          border: 1px solid rgba(204, 229, 255, 0.68);
          border-radius: clamp(20px, 5vw, 28px);
          color: #f5f8ff;
          background:
            radial-gradient(ellipse at 78% 18%, rgba(72, 169, 255, 0.46), transparent 39%),
            radial-gradient(ellipse at 8% 102%, rgba(0, 190, 255, 0.28), transparent 42%),
            linear-gradient(126deg, #061737 0%, #092c64 32%, #0753b9 68%, #073775 100%);
          box-shadow:
            0 26px 52px -25px rgba(4, 33, 82, 0.72),
            0 10px 25px -17px rgba(10, 65, 148, 0.78),
            inset 0 1px 0 rgba(255, 255, 255, 0.48),
            inset 0 -1px 0 rgba(3, 19, 51, 0.6);
          transform-style: preserve-3d;
          will-change: transform;
        }
        .blubank-card-orbit,
        .blubank-card-glare,
        .blubank-card-rim {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }
        .blubank-card-orbit {
          inset: -44% -16% auto auto;
          width: 76%;
          aspect-ratio: 1;
          border: 1px solid rgba(207, 232, 255, 0.12);
          border-radius: 50%;
          box-shadow: 0 0 0 24px rgba(199, 227, 255, 0.025), 0 0 0 52px rgba(199, 227, 255, 0.025);
          transform: translateZ(3px);
        }
        .blubank-card-glare {
          z-index: 5;
          background-image: radial-gradient(circle at var(--glare-x, 50%) var(--glare-y, 50%), rgba(255, 255, 255, 0.5), rgba(192, 226, 255, 0.2) 18%, transparent 59%);
          mix-blend-mode: screen;
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.26s ease;
        }
        .blubank-card-rim {
          z-index: 6;
          border-radius: inherit;
          box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.17), inset 0 0 30px rgba(168, 213, 255, 0.08);
        }
        .blubank-card-content {
          position: absolute;
          z-index: 2;
          inset: 0;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: clamp(17px, 5vw, 27px);
          transform-style: preserve-3d;
        }
        .blubank-card-top,
        .blubank-brand,
        .blubank-chip-row,
        .blubank-card-bottom {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .blubank-card-top {
          transform: translateZ(28px);
        }
        .blubank-brand {
          justify-content: flex-start;
          gap: 9px;
        }
        .blubank-brand-mark {
          position: relative;
          display: grid;
          place-items: center;
          width: 30px;
          height: 30px;
          border: 1px solid rgba(255, 255, 255, 0.48);
          border-radius: 11px;
          background: linear-gradient(145deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0.05));
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.32), 0 5px 12px rgba(3, 27, 69, 0.2);
        }
        .blubank-brand-mark i {
          position: absolute;
          width: 9px;
          height: 9px;
          border: 1.5px solid #d6f1ff;
          border-radius: 50%;
        }
        .blubank-brand-mark i:first-child { transform: translate(-3px, -2px); }
        .blubank-brand-mark i:nth-child(2) { transform: translate(3px, 2px); }
        .blubank-brand-mark b {
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background: #67ddff;
          box-shadow: 0 0 8px rgba(103, 221, 255, 0.9);
        }
        .blubank-brand-name {
          color: #fff;
          font-size: clamp(16px, 4vw, 19px);
          font-weight: 750;
          letter-spacing: -0.055em;
        }
        .blubank-brand-name span { font-weight: 450; opacity: 0.82; }
        .blubank-shetab-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 10px;
          border: 1px solid rgba(231, 243, 255, 0.31);
          border-radius: 999px;
          background: rgba(5, 25, 60, 0.31);
          color: rgba(255, 255, 255, 0.94);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.02em;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18);
          transform: translateZ(31px);
        }
        .shetab-mark {
          display: flex;
          align-items: center;
          gap: 2px;
        }
        .shetab-mark i {
          width: 4px;
          height: 9px;
          border: 1px solid #a7dcff;
          border-radius: 4px;
          transform: skewY(-23deg);
        }
        .shetab-mark i:nth-child(2) { height: 13px; }
        .blubank-card-middle {
          display: grid;
          gap: clamp(10px, 3.2vw, 16px);
          transform: translateZ(32px);
        }
        .blubank-chip-row { justify-content: flex-start; gap: 14px; }
        .blubank-chip {
          position: relative;
          width: clamp(38px, 10vw, 47px);
          height: clamp(29px, 7.3vw, 35px);
          overflow: hidden;
          border: 1px solid rgba(255, 243, 195, 0.76);
          border-radius: 8px;
          background: linear-gradient(135deg, #fff3bc, #d3ad64 48%, #f5df9e 100%);
          box-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.8), 0 4px 11px rgba(2, 23, 56, 0.24);
        }
        .blubank-chip::before,
        .blubank-chip::after,
        .blubank-chip span {
          position: absolute;
          content: '';
          border: 1px solid rgba(112, 82, 30, 0.55);
        }
        .blubank-chip::before { inset: 0 34%; border-top: 0; border-bottom: 0; }
        .blubank-chip::after { inset: 34% 0; border-left: 0; border-right: 0; }
        .blubank-chip span { inset: 34% 34%; border-radius: 4px; }
        .blubank-contactless {
          width: 24px;
          height: 24px;
          overflow: visible;
          stroke: rgba(232, 243, 255, 0.82);
          stroke-width: 1.65;
          stroke-linecap: round;
        }
        .blubank-card-number {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 9px;
          color: #fff;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: clamp(15px, 4vw, 20px);
          font-weight: 650;
          letter-spacing: 0.045em;
          line-height: 1.2;
          text-shadow: 0 2px 9px rgba(0, 15, 48, 0.34);
        }
        .blubank-mask { opacity: 0.84; letter-spacing: 0.14em; }
        .blubank-card-bottom {
          justify-content: flex-start;
          gap: clamp(13px, 4vw, 24px);
          transform: translateZ(28px);
        }
        .blubank-card-bottom > div {
          display: grid;
          gap: 4px;
        }
        .blubank-card-label {
          color: rgba(220, 237, 255, 0.68);
          font-size: 7px;
          font-weight: 600;
          letter-spacing: 0.13em;
        }
        .blubank-card-bottom strong {
          color: #fff;
          font-size: clamp(8px, 2.2vw, 10px);
          font-weight: 650;
          letter-spacing: 0.1em;
          white-space: nowrap;
        }
        .blubank-validity { margin-inline-start: auto; }
        .blubank-validity strong { font-size: 10px; letter-spacing: 0.07em; }
        .blubank-sample-mark {
          padding: 4px 6px;
          border: 1px solid rgba(221, 239, 255, 0.32);
          border-radius: 6px;
          color: rgba(229, 242, 255, 0.74);
          font-size: 7px;
          font-weight: 700;
          letter-spacing: 0.13em;
          transform: translateZ(34px) rotate(-8deg);
        }
        figcaption {
          margin-top: 7px;
          color: var(--muted);
          font-size: 10px;
          line-height: 1.6;
          text-align: center;
        }
        @media (prefers-reduced-motion: reduce) {
          .blubank-card { will-change: auto; }
        }
      `}</style>
    </figure>
  );
}
