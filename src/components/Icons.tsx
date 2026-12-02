/** 작은 선 아이콘 (글리프는 폰트마다 모양·크기가 달라 SVG로) */
type P = { className?: string };

export function BranchIcon({ className = "size-4" }: P) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="6" cy="4.5" r="2" />
      <circle cx="6" cy="19.5" r="2" />
      <circle cx="18" cy="8" r="2" />
      <path d="M6 6.5v11" />
      <path d="M18 10c0 4-4 5-12 7.5" />
    </svg>
  );
}

export function ChevronDown({ className = "size-4" }: P) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
