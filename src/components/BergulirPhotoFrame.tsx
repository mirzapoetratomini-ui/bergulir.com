interface BergulirPhotoFrameProps {
  /** Use 'sm' for small card thumbnails, 'md' for standard cards/editor preview, 'lg' for hero/reader photos */
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Diagonal navy-blue & emerald-green bottom branding ribbon matching the
 * official Bergulir.com photo template.
 */
export function BergulirPhotoFrame({ size = 'md' }: BergulirPhotoFrameProps) {
  const heightClass =
    size === 'sm' ? 'h-[18%] min-h-[26px]' : size === 'lg' ? 'h-[13%] min-h-[54px]' : 'h-[15%] min-h-[38px]';
  const logoHeightClass =
    size === 'sm'
      ? 'h-[62%] max-h-[22px]'
      : size === 'lg'
        ? 'h-[66%] max-h-[56px]'
        : 'h-[64%] max-h-[34px]';
  const padRightClass = size === 'sm' ? 'right-[2.5%]' : size === 'lg' ? 'right-[2.2%]' : 'right-[2.5%]';

  return (
    <div
      className={`pointer-events-none select-none absolute inset-x-0 bottom-0 z-10 overflow-hidden ${heightClass}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1200 140"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <defs>
          <linearGradient id="bgf-navy" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#122B43" />
            <stop offset="65%" stopColor="#1D4B74" />
            <stop offset="100%" stopColor="#1E5A88" />
          </linearGradient>
          <linearGradient id="bgf-green-main" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="35%" stopColor="#22C55E" />
            <stop offset="72%" stopColor="#4ADE80" />
            <stop offset="100%" stopColor="#86EFAC" />
          </linearGradient>
          <linearGradient id="bgf-green-base" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#065F46" />
            <stop offset="50%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#16A34A" />
          </linearGradient>
        </defs>

        {/* Left-to-center deep navy diagonal wedge */}
        <polygon points="0,12 690,140 0,140" fill="url(#bgf-navy)" />

        {/* Main vibrant green upward diagonal ribbon */}
        <polygon points="0,124 1200,8 1200,140 0,140" fill="url(#bgf-green-main)" />

        {/* Subtle bottom emerald anchor band */}
        <polygon points="0,140 1200,98 1200,140" fill="url(#bgf-green-base)" opacity="0.55" />
      </svg>

      <img
        src="/assets/aistudio/cropped-Untitled-design_20260114_220743_0000__1__3a1b2366.png"
        alt=""
        className={`absolute bottom-[10%] ${padRightClass} ${logoHeightClass} w-auto object-contain drop-shadow-[0_1px_2px_rgba(255,255,255,0.45)]`}
      />
    </div>
  );
}
