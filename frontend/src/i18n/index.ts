import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import bg from './bg';
import en from './en';

const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('vc-lang') : null;

void i18n.use(initReactI18next).init({
  resources: { bg: { translation: bg }, en: { translation: en } },
  lng: saved === 'en' ? 'en' : 'bg', // Bulgarian is the default language
  fallbackLng: 'bg',
  interpolation: { escapeValue: false },
});

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
  localStorage.setItem('vc-lang', lng);
});

export default i18n;
