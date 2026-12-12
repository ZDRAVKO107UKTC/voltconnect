import type { TFunction } from 'i18next';
import { ApiError } from './api';

/** Human readable message for any thrown value (server messages are already localized). */
export function errorMessage(e: unknown, t: TFunction) {
  if (e instanceof ApiError) {
    if (e.status === 429) return t('errors.rateLimited');
    if (e.status === 403) return t('errors.forbidden');
    if (e.fieldErrors && Object.keys(e.fieldErrors).length) return Object.values(e.fieldErrors).join('; ');
    return e.message || t('common.error');
  }
  if (e instanceof TypeError) return t('errors.network');
  return t('common.error');
}
