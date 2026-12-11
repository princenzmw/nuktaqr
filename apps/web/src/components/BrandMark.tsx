export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="7" fill="#0E1726" />
      <rect x="5" y="5" width="7" height="7" rx="1.5" stroke="#FFFFFF" strokeWidth="1.8" />
      <rect x="7.5" y="7.5" width="2" height="2" rx="0.5" fill="#14B8A6" />
      <rect x="16" y="5" width="7" height="7" rx="1.5" stroke="#FFFFFF" strokeWidth="1.8" />
      <rect x="18.5" y="7.5" width="2" height="2" rx="0.5" fill="#FFFFFF" />
      <rect x="5" y="16" width="7" height="7" rx="1.5" stroke="#FFFFFF" strokeWidth="1.8" />
      <rect x="7.5" y="18.5" width="2" height="2" rx="0.5" fill="#FFFFFF" />
      <circle cx="17.5" cy="17.5" r="2" fill="#14B8A6" />
      <rect x="20.5" y="20" width="2.5" height="2.5" rx="0.6" fill="#FFFFFF" />
      <rect x="15.5" y="21" width="2" height="2" rx="0.5" fill="#FFFFFF" />
      <rect x="21" y="15.5" width="2" height="2" rx="0.5" fill="#FFFFFF" />
    </svg>
  );
}
