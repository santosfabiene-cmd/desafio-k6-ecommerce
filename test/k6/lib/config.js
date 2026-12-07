export const baseUrl = (__ENV.BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
export const adminEmail = __ENV.API_EMAIL || 'admin@ecommerce.local';
export const adminPassword = __ENV.API_PASSWORD || '123456';

export const smoke = __ENV.PROFILE === 'smoke';
if (__ENV.PROFILE && !['smoke', 'load'].includes(__ENV.PROFILE)) {
  throw new Error('PROFILE deve ser smoke ou load');
}

export const thinkTime = Number(__ENV.THINK_TIME_SECONDS || '1');
if (!Number.isFinite(thinkTime) || thinkTime <= 0) {
  throw new Error('THINK_TIME_SECONDS deve ser um número positivo');
}
