import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/form';
import { PasswordInput } from '@/components/ui/password';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { date } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import { passwordSchema } from '@/pages/auth/schemas';
import type { User } from '@/lib/types';

export default function Profile() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const pSchema = z.object({
    firstName: z.string().trim().min(1, t('auth.required')).max(80),
    lastName: z.string().trim().min(1, t('auth.required')).max(80),
    phone: z.string().trim().max(32).regex(/^[+0-9 ()-]*$/, t('auth.invalidPhone')),
    locale: z.enum(['bg', 'en']),
  });
  type P = z.infer<typeof pSchema>;
  const profile = useForm<P>({ resolver: zodResolver(pSchema), values: user ? { firstName: user.firstName, lastName: user.lastName, phone: user.phone ?? '', locale: user.locale } : undefined });
  const cSchema = z.object({ currentPassword: z.string().min(1, t('auth.required')), newPassword: passwordSchema(t), confirm: z.string() })
    .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: t('auth.passwordMismatch') });
  type C = z.infer<typeof cSchema>;
  const pw = useForm<C>({ resolver: zodResolver(cSchema) });
  if (!user) return null;

  const saveProfile = async (v: P) => {
    try { setUser(await api<User>('/users/me', { method: 'PUT', body: { ...v, phone: v.phone || null } })); toast.success(t('common.saved')); } catch (e) { toast.error(errorMessage(e, t)); }
  };
  const changePw = async (v: C) => {
    try { await api('/auth/change-password', { method: 'POST', body: { currentPassword: v.currentPassword, newPassword: v.newPassword } }); toast.success(t('profile.passwordChanged')); pw.reset(); } catch (e) { toast.error(errorMessage(e, t)); }
  };
  const pe = profile.formState.errors; const ce = pw.formState.errors;
  return (
    <div className="space-y-6">
      <PageHeader title={t('profile.title')} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t('profile.personal')}</CardTitle></CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={profile.handleSubmit(saveProfile)} noValidate>
              <Field label={t('auth.email')} htmlFor="pe"><Input id="pe" value={user.email} disabled readOnly /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t('auth.firstName')} htmlFor="pf" error={pe.firstName?.message}><Input id="pf" {...profile.register('firstName')} /></Field>
                <Field label={t('auth.lastName')} htmlFor="pl" error={pe.lastName?.message}><Input id="pl" {...profile.register('lastName')} /></Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t('auth.phone')} htmlFor="pp" error={pe.phone?.message}><Input id="pp" {...profile.register('phone')} /></Field>
                <Field label={t('common.language')} htmlFor="plo"><Select id="plo" {...profile.register('locale')}><option value="bg">Български</option><option value="en">English</option></Select></Field>
              </div>
              <Button type="submit" loading={profile.formState.isSubmitting}>{t('common.save')}</Button>
            </form>
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>{t('profile.account')}</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-muted-foreground">{t('profile.roles')}</dt><dd className="flex flex-wrap justify-end gap-1">{user.roles.map((r) => <Badge key={r} variant="accent">{t(`role.${r}`)}</Badge>)}</dd>
                <dt className="text-muted-foreground">{t('profile.idTag')}</dt><dd className="text-right font-mono">{user.idTag}</dd>
                <dt className="text-muted-foreground">{t('profile.memberSince')}</dt><dd className="text-right">{date(user.createdAt)}</dd>
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{t('auth.changePassword')}</CardTitle></CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={pw.handleSubmit(changePw)} noValidate>
                <Field label={t('auth.currentPassword')} htmlFor="cp0" error={ce.currentPassword?.message}><PasswordInput id="cp0" autoComplete="current-password" {...pw.register('currentPassword')} /></Field>
                <Field label={t('auth.newPassword')} htmlFor="cp1" error={ce.newPassword?.message} hint={t('auth.passwordHint')}><PasswordInput id="cp1" autoComplete="new-password" {...pw.register('newPassword')} /></Field>
                <Field label={t('auth.confirmPassword')} htmlFor="cp2" error={ce.confirm?.message}><PasswordInput id="cp2" autoComplete="new-password" {...pw.register('confirm')} /></Field>
                <Button type="submit" loading={pw.formState.isSubmitting}>{t('auth.setPassword')}</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
