import { randomBytes } from 'node:crypto';
process.env.NODE_ENV='test';
process.env.JWT_SECRET=randomBytes(48).toString('hex');
process.env.MONGO_URI='mongodb://127.0.0.1:1/emmaus-test';
process.env.REDIS_URL='';
process.env.SMTP_HOST='';
process.env.CORS_ORIGINS='https://mission-emmaus.org,https://www.mission-emmaus.org';
