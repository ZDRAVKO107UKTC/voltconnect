import { z } from 'zod';
import type { TFunction } from 'i18next';

/** Same rule as the backend (AuthDtos.PASSWORD_REGEX): 8-72 chars, at least one letter and one digit. */
export const PASSWORD_RE = /^(?=.*[A-Za-zА-Яа-я])(?=.*\d).{8,72}$/;

export const passwordSchema = (t: TFunction) => z.string().regex(PASSWORD_RE, t('auth.passwordHint'));
export const emailSchema = (t: TFunction) => z.string().trim().min(1, t('auth.required')).email(t('auth.invalidEmail')).max(160);
