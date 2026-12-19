import { useState } from 'react';
import { Newspaper } from 'lucide-react';
import { resolveMediaUrl } from '../lib/format';
import { BergulirPhotoFrame } from './BergulirPhotoFrame';

interface EditorialImageProps {
  src?: string;
  alt: string;
  category?: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  showFrame?: boolean;
  frameSize?: 'sm' | 'md' | 'lg';
  children?: React.ReactNode;
}

export function EditorialImage({
  src,
  alt,
  category,
  className = '',
  imgClassName = '',
  priority = false,
  showFrame = false,
  frameSize = 'md',
  children,
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveMediaUrl(src);

  if (!resolved || failed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-[#0F2430] via-[#173A4A] to-[#0E7490] flex flex-col justify-end p-6 text-white ${className}`}
        role="img"
        aria-label={alt}
      >
        {children ? (
          children
        ) : (
          <>
            <Newspaper className="w-7 h-7 opacity-35 mb-auto" aria-hidden="true" />
            {category && (
              <span className="text-[11px] font-medium tracking-wider uppercase text-cyan-200 mb-1">
                {category}
              </span>
            )}
            <p className="font-serif text-sm leading-snug line-clamp-2 text-white/95">{alt}</p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-slate-900/10 dark:bg-slate-800 ${className}`}>
      <img
        src={resolved}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${imgClassName}`}
      />
      {showFrame && <BergulirPhotoFrame size={frameSize} />}
      {children}
    </div>
  );
}
