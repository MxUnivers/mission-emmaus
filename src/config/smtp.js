// SMTP_PASS est accepté pour les environnements qui utilisent ce nom.
export function smtpOptions(env=process.env){
  const password=env.SMTP_PASSWORD || env.SMTP_PASS;
  return {
    host:env.SMTP_HOST,port:Number(env.SMTP_PORT || 587),secure:env.SMTP_SECURE==='true',
    connectionTimeout:10000,greetingTimeout:10000,socketTimeout:30000,
    ...(env.SMTP_USER?{auth:{user:env.SMTP_USER,pass:password}}:{})
  };
}
export function smtpConfigured(env=process.env){
  return Boolean(env.SMTP_HOST && env.MAIL_FROM && (!env.SMTP_USER || env.SMTP_PASSWORD || env.SMTP_PASS));
}
