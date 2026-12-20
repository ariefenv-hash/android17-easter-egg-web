import type { ReactNode } from 'react';

// Minimal inline Lucide-style icons. Avoids pulling a multi-thousand-file icon
// package into a static demo that only needs three glyphs.
function Svg({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

type IconProps = { className?: string };

export const Sparkles = ({ className }: IconProps) => (
  <Svg className={className}>
    <path d="m12 3-1.9 5.8L4 11l6.1 2.2L12 19l1.9-5.8L20 11l-6.1-2.2L12 3Z" />
    <path d="M5 3v4M3 5h4M19 17v4M17 19h4" />
  </Svg>
);

export const Compass = ({ className }: IconProps) => (
  <Svg className={className}>
    <circle cx="12" cy="12" r="10" />
    <path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12Z" />
  </Svg>
);

export const Monitor = ({ className }: IconProps) => (
  <Svg className={className}>
    <rect x="2" y="3" width="20" height="14" rx="2" />
    <path d="M8 21h8M12 17v4" />
  </Svg>
);

export const Eye = ({ className }: IconProps) => (
  <Svg className={className}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);

export const EyeOff = ({ className }: IconProps) => (
  <Svg className={className}>
    <path d="M10.6 5.2A10.9 10.9 0 0 1 12 5c6.4 0 10 7 10 7a17.3 17.3 0 0 1-2.3 3.2" />
    <path d="M6.2 6.2A17.2 17.2 0 0 0 2 12s3.6 7 10 7a10.8 10.8 0 0 0 4.1-.8" />
    <path d="m3 3 18 18" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </Svg>
);
