import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input } from '@/components/ui/form';
import { PasswordInput } from '@/components/ui/password';
import { useAuth } from '@/lib/auth';
import { ApiError } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { AuthCard } from './AuthCard';
import { emailSchema, passwordSchema } from './schemas';

export default function Register() {
  const { t } = useTranslation();
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const schema = z.object({
    firstName: z.string().trim().min(1, t('auth.required')).max(80),
    lastName: z.string().trim().min(1, t('auth.required')).max(80),
    email: emailSchema(t),
    phone: z.string().trim().max(32).regex(/^[+0-9 ()-]*$/, t('auth.invalidPhone')).optional(),
    password: passwordSchema(t),
    confirm: z.string(),
    accept: z.literal(true, { error: t('auth.mustAccept') }),
  }).refine((v) => v.password === v.confirm, { path: ['confirm'], message: t('auth.passwordMismatch') });
  type F = z.infer<typeof schema>;
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<F>({ resolver: zodResolver(schema) });

  const onSubmit = async ({ confirm: _c, accept: _a, ...v }: F) => {
    try {
      await signUp({ ...v, phone: v.phone || undefined });
      toast.success(t('auth.welcome'));
      navigate('/dashboard', { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors) Object.entries(e.fieldErrors).forEach(([k, m]) => setError(k as keyof F, { message: m }));
      toast.error(errorMessage(e, t));
    }
  };

  return (
    <AuthCard title={t('auth.registerTitle')} footer={<>{t('auth.haveAccount')} <Link to="/login" className="text-accent hover:underline">{t('nav.login')}</Link></>}>
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('auth.firstName')} htmlFor="firstName" error={errors.firstName?.message}><Input id="firstName" autoComplete="given-name" {...register('firstName')} /></Field>
          <Field label={t('auth.lastName')} htmlFor="lastName" error={errors.lastName?.message}><Input id="lastName" autoComplete="family-name" {...register('lastName')} /></Field>
        </div>
        <Field label={t('auth.email')} htmlFor="email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" {...register('email')} /></Field>
        <Field label={`${t('auth.phone')} (${t('common.optional')})`} htmlFor="phone" error={errors.phone?.message}><Input id="phone" type="tel" autoComplete="tel" {...register('phone')} /></Field>
        <Field label={t('auth.password')} htmlFor="password" error={errors.password?.message} hint={t('auth.passwordHint')}><PasswordInput id="password" autoComplete="new-password" {...register('password')} /></Field>
        <Field label={t('auth.confirmPassword')} htmlFor="confirm" error={errors.confirm?.message}><PasswordInput id="confirm" autoComplete="new-password" {...register('confirm')} /></Field>
        <div>
          <Checkbox label={<>{t('auth.acceptPrivacy')} (<Link to="/privacy" className="text-accent hover:underline">{t('nav.privacy')}</Link>)</>} {...register('accept')} />
          {errors.accept && <p className="mt-1 text-xs text-danger">{errors.accept.message}</p>}
        </div>
        <Button type="submit" className="w-full" loading={isSubmitting}>{t('nav.register')}</Button>
      </form>
    </AuthCard>
  );
}
