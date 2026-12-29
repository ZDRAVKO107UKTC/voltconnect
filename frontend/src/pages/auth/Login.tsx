import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { PasswordInput } from '@/components/ui/password';
import { useAuth, homeFor } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { AuthCard } from './AuthCard';
import { emailSchema } from './schemas';

const DEMO_MODE = import.meta.env.VITE_DEMO_MODE !== 'false';
const DEMO_ACCOUNTS = [
  { role: 'ADMIN', email: 'admin@voltconnect.demo' },
  { role: 'OPERATOR', email: 'operator@voltconnect.demo' },
  { role: 'TECHNICIAN', email: 'technician@voltconnect.demo' },
  { role: 'CUSTOMER', email: 'customer@voltconnect.demo' },
];

export default function Login() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const schema = z.object({ email: emailSchema(t), password: z.string().min(1, t('auth.required')) });
  type F = z.infer<typeof schema>;
  const { register, handleSubmit, setValue, setFocus, formState: { errors, isSubmitting } } = useForm<F>({ resolver: zodResolver(schema) });

  const onSubmit = async (v: F) => {
    try {
      const u = await login(v.email, v.password);
      navigate(from || homeFor(u), { replace: true });
    } catch (e) { toast.error(errorMessage(e, t)); }
  };

  return (
    <AuthCard title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}
      footer={<>{t('auth.noAccount')} <Link to="/register" className="text-accent hover:underline">{t('nav.register')}</Link></>}>
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field label={t('auth.email')} htmlFor="email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" {...register('email')} /></Field>
        <Field label={t('auth.password')} htmlFor="password" error={errors.password?.message}><PasswordInput id="password" autoComplete="current-password" {...register('password')} /></Field>
        <div className="flex justify-end"><Link to="/forgot-password" className="text-sm text-accent hover:underline">{t('auth.forgot')}</Link></div>
        <Button type="submit" className="w-full" loading={isSubmitting}>{t('nav.login')}</Button>
      </form>
      {DEMO_MODE && (
        <div className="rounded-2xl bg-foreground/4 p-4">
          <p className="eyebrow mb-3">{t('auth.demoAccounts')}</p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((a) => (
              <Button key={a.email} type="button" size="sm" variant="outline" className="justify-start" onClick={() => { setValue('email', a.email); setFocus('password'); }}>
                <span className="h-2 w-2 rounded-full bg-primary" aria-hidden />{t(`role.${a.role}`)}
              </Button>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t('auth.demoHint')}</p>
        </div>
      )}
    </AuthCard>
  );
}
