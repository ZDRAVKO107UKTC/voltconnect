import { useTranslation } from 'react-i18next';
import { TextPage } from './TextPage';
import { PRIVACY } from './content';

export default function Privacy() {
  const { t } = useTranslation();
  return <TextPage title={t('privacy.title')} sections={PRIVACY} />;
}
