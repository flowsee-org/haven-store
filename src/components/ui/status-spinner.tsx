export type StatusSpinnerState = 'loading' | 'success';

export function StatusSpinner({
  state = 'loading',
  size = 18,
  className = '',
  label,
}: {
  state?: StatusSpinnerState;
  size?: number;
  className?: string;
  label?: string;
}) {
  return (
    <svg
      className={`status-spinner status-spinner--${state}${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'status' : undefined}
    >
      <circle className="status-spinner-ring" cx="12" cy="12" r="9" />
      <path className="status-spinner-check" d="m7 12.5 3.2 3.2L17.5 8" />
      <style jsx>{`
        .status-spinner {
          display: block;
          flex: none;
          overflow: visible;
        }
        .status-spinner-ring,
        .status-spinner-check {
          stroke: currentColor;
          stroke-width: 2.5;
          stroke-linecap: round;
          stroke-linejoin: round;
        }
        .status-spinner-ring {
          transform-origin: 50% 50%;
          stroke-dasharray: 38 56.55;
          transition:
            stroke-dasharray 0.34s cubic-bezier(0.2, 0.75, 0.25, 1),
            transform 0.38s cubic-bezier(0.2, 0.75, 0.25, 1),
            opacity 0.2s ease;
        }
        .status-spinner--loading .status-spinner-ring {
          animation: status-spinner-rotate 0.82s linear infinite;
        }
        .status-spinner-check {
          stroke-dasharray: 20;
          stroke-dashoffset: 20;
          opacity: 0;
          transition:
            stroke-dashoffset 0.38s cubic-bezier(0.2, 0.75, 0.25, 1),
            opacity 0.16s ease;
        }
        .status-spinner--success .status-spinner-ring {
          stroke-dasharray: 0 56.55;
          transform: scale(0.64) rotate(150deg);
          opacity: 0;
          animation: none;
        }
        .status-spinner--success .status-spinner-check {
          stroke-dashoffset: 0;
          opacity: 1;
          transition-delay: 0.06s;
        }
        @keyframes status-spinner-rotate {
          to { transform: rotate(360deg); }
        }
        @media (prefers-reduced-motion: reduce) {
          .status-spinner--loading .status-spinner-ring {
            animation: none;
          }
          .status-spinner-ring,
          .status-spinner-check {
            transition-duration: 0.12s;
            transition-delay: 0s;
          }
        }
      `}</style>
    </svg>
  );
}
