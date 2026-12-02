import { useState } from 'react';
import { Shirt } from 'lucide-react';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  compact?: boolean;
}

export function ProductImage({
  src,
  alt,
  className = '',
  imgClassName = 'h-full w-full object-contain p-2',
  compact = false,
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F3F5F8] text-slate-400 select-none ${className}`}
        aria-label={alt}
      >
        <Shirt className={compact ? 'h-4 w-4' : 'h-8 w-8 mb-1.5'} strokeWidth={1.6} />
        {!compact && (
          <span className="max-w-[85%] truncate text-[11px] font-medium text-slate-500">
            {alt}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-white flex items-center justify-center ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className={imgClassName}
      />
    </div>
  );
}
