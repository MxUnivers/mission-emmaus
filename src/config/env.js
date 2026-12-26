import dotenv from 'dotenv';
import { parseCorsOrigins } from './cors.js';
dotenv.config();

export function parseTrustProxyHops(value){
  if(value==null || value==='')return 0;
  if(!/^[0-5]$/.test(String(value)))throw new Error('TRUST_PROXY_HOPS doit être un entier de 0 à 5.');
  return Number(value);
}

export const env = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/emmaus',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS || process.env.FRONTEND_URL || 'http://localhost:5173'),
  defaultLang: process.env.DEFAULT_LANG || 'fr',
  trustProxyHops:parseTrustProxyHops(process.env.TRUST_PROXY_HOPS),
};

if(process.env.NODE_ENV==='production' && (env.jwtSecret.length<32 || ['dev-secret-change-me','change-moi-en-prod-tres-long-aleatoire'].includes(env.jwtSecret))) {
  throw new Error('JWT_SECRET de production doit être une valeur aléatoire unique de 32 caractères minimum.');
}
