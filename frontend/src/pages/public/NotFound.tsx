import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Photo } from '@/components/photo/Photo';

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="relative isolate flex min-h-[70dvh] flex-col items-center justify-center gap-4 overflow-hidden px-5 py-24 text-center">
      <div className="absolute inset-0 -z-10" aria-hidden>
        <Photo id="station2" sizes="100vw" className="opacity-30" />
        <div className="absolute inset-0 bg-linear-to-b from-background/60 via-background/80 to-background" />
      </div>
      <p className="num text-7xl font-semibold text-primary">404</p>
      <h1 className="text-xl font-semibold">{t('errors.notFound')}</h1>
      <Button asChild><Link to="/">{t('errors.goHome')}</Link></Button>
    </div>
  );
}
