import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/form';
import { PasswordInput } from '@/components/ui/password';
import { EmptyState } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { AuthCard } from './AuthCard';
import { passwordSchema } from './schemas';

export default function ResetPassword() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token');
  const navigate = useNavigate();
  const schema = z.object({ newPassword: passwordSchema(t), confirm: z.string() })
    .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: t('auth.passwordMismatch') });
  type F = z.infer<typeof schema>;
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<F>({ resolver: zodResolver(schema) });
  if (!token) return <EmptyState title={t('auth.invalidLink')} action={<Button asChild><Link to="/forgot-password">{t('auth.forgotTitle')}</Link></Button>} />;
  const onSubmit = async (v: F) => {
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, newPassword: v.newPassword } });
      toast.success(t('auth.resetDone'));
      navigate('/login', { replace: true });
    } catch (e) { toast.error(errorMessage(e, t)); }
  };
  return (
    <AuthCard title={t('auth.resetTitle')}>
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field label={t('auth.newPassword')} htmlFor="np" error={errors.newPassword?.message} hint={t('auth.passwordHint')}><PasswordInput id="np" autoComplete="new-password" {...register('newPassword')} /></Field>
        <Field label={t('auth.confirmPassword')} htmlFor="cp" error={errors.confirm?.message}><PasswordInput id="cp" autoComplete="new-password" {...register('confirm')} /></Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>{t('auth.setPassword')}</Button>
      </form>
    </AuthCard>
  );
}
