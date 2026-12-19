export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? '/api'
).replace(/\/+$/, '');

export const API_TIMEOUT_MS = 12000;

export const AUTH_TOKEN_STORAGE_KEY = 'civix_ai_access_token_v2';
export const AUTH_USER_STORAGE_KEY = 'civix_ai_auth_user_v2';
export const AUTH_EMAIL_STORAGE_KEY = 'civix_ai_user_email_v2';
