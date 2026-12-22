const env = process.env;
module.exports = {
  utcOffset: '+01:00', maxUploadMb: 20,
  baseUrl: (env.BASE_URL || env.RENDER_EXTERNAL_URL || '').replace(/\/$/, ''),
  databaseUrl: env.DATABASE_URL || '', production: env.NODE_ENV === 'production',
  adminEmail: (env.ADMIN_EMAIL || '').trim().toLowerCase(), adminPassword: env.ADMIN_PASSWORD || '',
};
