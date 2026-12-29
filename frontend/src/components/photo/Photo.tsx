import { useTranslation } from 'react-i18next';
import { ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PHOTOS, type PhotoId } from './photos';

/**
 * Self-hosted stock photo (Unsplash Licence) served from /photos in two widths.
 * Decorative by default; pass `alt` for meaningful images.
 */
export function Photo({ id, alt, className, sizes = '(min-width: 1024px) 50vw, 100vw', eager = false }: {
  id: PhotoId; alt?: string; className?: string; sizes?: string; eager?: boolean;
}) {
  const base = `/photos/${PHOTOS[id].file}`;
  return (
    <img
      src={`${base}-1600.webp`}
      srcSet={`${base}-800.webp 800w, ${base}-1600.webp 1600w`}
      sizes={sizes}
      alt={alt ?? ''}
      aria-hidden={alt ? undefined : true}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={cn('h-full w-full object-cover', className)}
    />
  );
}

/** Small tag stating that a station photo is illustrative, not of that station. */
export function IllustrationTag({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span title={t('volt.photo.illustrationHint')} className={cn('inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-white backdrop-blur-sm', className)}>
      <ImageIcon className="h-3 w-3" aria-hidden />{t('volt.photo.illustration')}
      <span className="sr-only">: {t('volt.photo.illustrationHint')}</span>
    </span>
  );
}

/** Station header photo: one of four illustrative photos, picked steadily from the station id. */
export function StationPhoto({ stationId, className }: { stationId: string | number; className?: string }) {
  const { t } = useTranslation();
  const key = String(stationId);
  let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  const id = (['station1', 'station2', 'station3', 'station4'] as const)[h % 4];
  return (
    <div className={cn('relative overflow-hidden bg-surface', className)}>
      <Photo id={id} alt={t('volt.photo.station')} sizes="(min-width: 1024px) 60vw, 100vw" />
      <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-background/70 via-transparent to-transparent" aria-hidden />
      <IllustrationTag className="absolute right-2 top-2" />
    </div>
  );
}
