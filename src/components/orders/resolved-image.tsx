'use client';

import * as React from 'react';
import { resolveMediaUrl } from '@/lib/supabase/storage';
import { ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';

const signedUrlCache = new Map<string, string>();

interface ResolvedImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  fallbackText?: string;
}

export function ResolvedImage({
  src,
  alt = 'Imagem',
  className,
  fallbackText,
  ...rest
}: ResolvedImageProps) {
  const [resolved, setResolved] = React.useState<string | null>(() => {
    if (!src) return null;
    if (!src.startsWith('supabase://')) return src;
    return signedUrlCache.get(src) || null;
  });
  const [loading, setLoading] = React.useState<boolean>(() => Boolean(src && src.startsWith('supabase://') && !signedUrlCache.get(src)));
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    setError(false);

    if (!src) {
      setResolved(null);
      setLoading(false);
      return;
    }

    if (!src.startsWith('supabase://')) {
      setResolved(src);
      setLoading(false);
      return;
    }

    const cached = signedUrlCache.get(src);
    if (cached) {
      setResolved(cached);
      setLoading(false);
      return;
    }

    setLoading(true);
    resolveMediaUrl(src)
      .then((url) => {
        if (!active) return;
        if (url) {
          signedUrlCache.set(src, url);
          setResolved(url);
        } else {
          setError(true);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [src]);

  if (loading) {
    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-md bg-muted animate-pulse text-muted-foreground text-xs',
          className
        )}
        aria-label="Carregando imagem..."
      />
    );
  }

  if (error || !resolved) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center gap-1 rounded-md border bg-muted/40 text-muted-foreground p-2 text-xs',
          className
        )}
        title={fallbackText || alt}
      >
        <ImageOff className="h-4 w-4 opacity-60" />
        {fallbackText && <span className="truncate max-w-full">{fallbackText}</span>}
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      className={className}
      onError={() => setError(true)}
      {...rest}
    />
  );
}
