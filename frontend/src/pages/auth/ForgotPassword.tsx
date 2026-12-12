import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { AuthCard } from './AuthCard';
import { emailSchema } from './schemas';

export default function ForgotPassword() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const schema = z.object({ email: emailSchema(t) });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string }>({ resolver: zodResolver(schema) });
  const onSubmit = async (v: { email: string }) => {
    try { await api('/auth/forgot-password', { method: 'POST', body: v }); setSent(true); } catch (e) { toast.error(errorMessage(e, t)); }
  };
  return (
    <AuthCard title={t('auth.forgotTitle')} subtitle={t('auth.forgotSubtitle')} footer={<Link to="/login" className="text-accent hover:underline">{t('common.back')}</Link>}>
      {sent ? (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <MailCheck className="h-10 w-10 text-primary" />
          <p className="text-sm text-muted-foreground">{t('auth.linkSent')}</p>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Field label={t('auth.email')} htmlFor="email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" {...register('email')} /></Field>
          <Button type="submit" className="w-full" loading={isSubmitting}>{t('auth.sendLink')}</Button>
        </form>
      )}
    </AuthCard>
  );
}
