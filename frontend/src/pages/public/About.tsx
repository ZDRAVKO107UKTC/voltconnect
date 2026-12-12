import { useTranslation } from 'react-i18next';
import { TextPage } from './TextPage';
import { ABOUT } from './content';

export default function About() {
  const { t } = useTranslation();
  return <TextPage title={t('about.title')} sections={ABOUT} />;
}
