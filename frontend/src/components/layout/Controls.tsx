import { Bell, Languages, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/theme';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';

export function LanguageSwitch() {
  const { i18n, t } = useTranslation();
  const { user } = useAuth();
  const next = i18n.language === 'bg' ? 'en' : 'bg';
  return (
    <Button variant="ghost" size="sm" className="h-10 gap-1.5 px-2.5 font-semibold" aria-label={`${t('common.language')}: ${next.toUpperCase()}`} onClick={() => {
      void i18n.changeLanguage(next);
      if (user) void api('/users/me', { method: 'PUT', body: { firstName: user.firstName, lastName: user.lastName, phone: user.phone, locale: next } }).catch(() => undefined);
    }}>
      <Languages className="h-4 w-4" aria-hidden /> <span className="text-xs">{next.toUpperCase()}</span>
    </Button>
  );
}

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const { t } = useTranslation();
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label={`${t('common.theme')}: ${theme === 'dark' ? t('common.light') : t('common.dark')}`}>
      {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </Button>
  );
}

export function NotificationBell() {
  const { t } = useTranslation();
  const { data } = useQuery({ queryKey: ['notifications', 'unread'], queryFn: () => api<{ count: number }>('/notifications/unread-count'), refetchInterval: 60000 });
  const count = data?.count ?? 0;
  return (
    <Button asChild variant="ghost" size="icon" aria-label={`${t('nav.notifications')} (${count})`}>
      <Link to="/notifications" className="relative">
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-background" aria-hidden>{count > 9 ? '9+' : count}</span>}
      </Link>
    </Button>
  );
}
