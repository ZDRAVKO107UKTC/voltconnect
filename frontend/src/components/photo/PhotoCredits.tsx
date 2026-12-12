import { useTranslation } from 'react-i18next';
import { PHOTOS } from './photos';

/** Footer line crediting the Unsplash photographers whose photos the site uses. */
export function PhotoCredits() {
  const { t } = useTranslation();
  const list = Object.values(PHOTOS);
  return (
    <p className="max-w-3xl leading-relaxed sm:text-right">
      {t('volt.photo.credits')}:{' '}
      {list.map((p, i) => (
        <span key={p.file}>
          <a href={p.url} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-foreground hover:underline">{p.author}</a>
          {i < list.length - 1 ? ', ' : ''}
        </span>
      ))}
      {' · '}
      <a href="https://unsplash.com/license" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-foreground hover:underline">{t('volt.photo.license')}</a>
    </p>
  );
}
