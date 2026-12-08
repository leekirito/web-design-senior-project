import { cn } from '../lib/cn';

export function BrandMark({
  size = 'md',
  tone = 'brand',
  className,
}: {
  size?: 'sm' | 'md';
  tone?: 'brand' | 'ink';
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center border-2 border-double font-display leading-none font-semibold tracking-tight',
        size === 'sm' ? 'size-7 text-[10px]' : 'size-9 text-[11px]',
        tone === 'brand' ? 'border-accent-on-brand text-accent-on-brand' : 'border-primary text-primary',
        className,
      )}
    >
      OJT
    </span>
  );
}
