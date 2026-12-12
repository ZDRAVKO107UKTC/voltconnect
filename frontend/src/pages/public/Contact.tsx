import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, Input, Textarea } from '@/components/ui/form';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';

export default function Contact() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const schema = z.object({
    name: z.string().trim().min(1, t('auth.required')).max(120),
    email: z.string().trim().email(t('auth.invalidEmail')).max(160),
    subject: z.string().trim().min(1, t('auth.required')).max(160),
    message: z.string().trim().min(10, t('contact.minLength')).max(4000),
  });
  type F = z.infer<typeof schema>;
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<F>({
    resolver: zodResolver(schema),
    defaultValues: { name: user ? `${user.firstName} ${user.lastName}` : '', email: user?.email ?? '', subject: '', message: '' },
  });
  const onSubmit = async (v: F) => {
    try {
      await api('/contact', { method: 'POST', body: v });
      toast.success(t('contact.sent'));
      reset({ ...v, subject: '', message: '' });
    } catch (e) { toast.error(errorMessage(e, t)); }
  };
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-2 flex items-center gap-2 text-3xl font-bold"><Mail className="h-7 w-7 text-primary" /> {t('contact.title')}</h1>
      <p className="mb-6 text-muted-foreground">{t('contact.subtitle')}</p>
      <Card><CardContent className="p-6">
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('contact.name')} htmlFor="c-name" error={errors.name?.message}><Input id="c-name" {...register('name')} /></Field>
            <Field label={t('auth.email')} htmlFor="c-email" error={errors.email?.message}><Input id="c-email" type="email" {...register('email')} /></Field>
          </div>
          <Field label={t('contact.subject')} htmlFor="c-subject" error={errors.subject?.message}><Input id="c-subject" {...register('subject')} /></Field>
          <Field label={t('contact.message')} htmlFor="c-message" error={errors.message?.message}><Textarea id="c-message" rows={6} {...register('message')} /></Field>
          <Button type="submit" loading={isSubmitting}>{t('contact.send')}</Button>
        </form>
      </CardContent></Card>
    </div>
  );
}
