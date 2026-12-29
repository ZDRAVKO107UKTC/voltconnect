import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth, homeFor } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose } from '@/components/ui/dialog';
import { Logo } from './Logo';
import { PhotoCredits } from '@/components/photo/PhotoCredits';
import { LanguageSwitch, ThemeToggle } from './Controls';
import { PUBLIC_LINKS } from './nav';

const LINKS = [{ to: '/map', label: 'nav.map' }, ...PUBLIC_LINKS];

export default function PublicLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const link = ({ isActive }: { isActive: boolean }) => cn('rounded-full px-3 py-1.5 text-[13px] transition-colors duration-200', isActive ? 'text-foreground' : 'text-foreground/70 hover:text-foreground');
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="skip-link">{t('common.skipToContent')}</a>
      <header className="sticky top-0 z-500 border-b border-border bg-background/85 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-2 px-5">
          <Logo />
          <nav className="ml-6 hidden items-center lg:flex" aria-label={t('nav.menu')}>
            {LINKS.map((l) => <NavLink key={l.to} to={l.to} className={link}>{t(l.label)}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <LanguageSwitch />
            <ThemeToggle />
            <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden />
            {user
              ? <Button asChild size="sm"><Link to={homeFor(user)}>{t('nav.dashboard')}</Link></Button>
              : <><Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link to="/login">{t('nav.login')}</Link></Button>
                  <Button asChild size="sm" className="hidden sm:inline-flex"><Link to="/register">{t('nav.register')}</Link></Button></>}
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t('nav.menu')} aria-expanded={open} onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></Button>
          </div>
        </div>
      </header>

      <Sheet open={open} onOpenChange={setOpen} title={t('nav.menu')}>
        <div className="flex h-16 items-center justify-between border-b px-4">
          <Logo />
          <SheetClose asChild><Button variant="ghost" size="icon" aria-label={t('common.close')}><X className="h-5 w-5" /></Button></SheetClose>
        </div>
        <nav className="flex flex-col gap-1 p-3" aria-label={t('nav.menu')}>
          {LINKS.map((l) => <NavLink key={l.to} to={l.to} onClick={() => setOpen(false)} className={({ isActive }) => cn('flex min-h-[44px] items-center rounded-lg px-3 text-base', isActive ? 'bg-primary/10 font-semibold text-primary' : 'hover:bg-muted')}>{t(l.label)}</NavLink>)}
        </nav>
        {!user && (
          <div className="mt-auto grid gap-2 border-t p-4">
            <Button asChild variant="outline" onClick={() => setOpen(false)}><Link to="/login">{t('nav.login')}</Link></Button>
            <Button asChild onClick={() => setOpen(false)}><Link to="/register">{t('nav.register')}</Link></Button>
          </div>
        )}
      </Sheet>

      <main id="main" tabIndex={-1} className="flex-1 outline-hidden"><Outlet /></main>
      <footer className="border-t border-border bg-surface text-xs">
        <div className="mx-auto grid max-w-[1320px] gap-6 border-b border-border px-5 py-10 sm:grid-cols-[1.5fr_1fr]">
          <div className="space-y-3">
            <Logo />
            <p className="max-w-sm text-muted-foreground">{t('landing.footerTagline')}</p>
            <p className="text-xs text-warning">{t('common.demoNotice')}</p>
          </div>
          <nav className="flex flex-col gap-2 sm:items-end" aria-label="footer">
            {LINKS.map((l) => <Link key={l.to} to={l.to} className="text-muted-foreground hover:text-foreground">{t(l.label)}</Link>)}
          </nav>
        </div>
        <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-5 py-4 text-muted-foreground sm:flex-row sm:items-start sm:justify-between sm:gap-8">
          <span className="num shrink-0">© {new Date().getFullYear()} VoltConnect · OCPP 1.6J</span>
          <PhotoCredits />
        </div>
      </footer>
    </div>
  );
}
