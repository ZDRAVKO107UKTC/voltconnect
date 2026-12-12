import { forwardRef, useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from './form';

/** Password input with a reveal toggle; paste and password managers keep working (WCAG 2.2 accessible authentication). */
export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>>(({ className, ...p }, ref) => {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input ref={ref} type={show ? 'text' : 'password'} className={`pr-11 ${className ?? ''}`} {...p} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show} title={show ? t('common.hideChars') : t('common.showChars')}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted-foreground transition-colors hover:text-foreground">
        {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
        <span className="sr-only">{show ? t('common.hideChars') : t('common.showChars')}</span>
      </button>
    </div>
  );
});
PasswordInput.displayName = 'PasswordInput';
