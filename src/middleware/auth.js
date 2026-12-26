import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export function signToken(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role, version: user.tokenVersion || 0 }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

/** Vérifie le JWT, charge l'utilisateur. 401 si absent/invalide. */
export async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Non authentifié' });
    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.id).select('-notes');
    if (!user || !user.isActive || (decoded.version || 0) !== (user.tokenVersion || 0)) return res.status(401).json({ message: 'Compte inactif' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Token invalide' });
  }
}

/** Exige un rôle parmi la liste. Usage : requireRole('admin'), requireRole('admin','editor') */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Non authentifié' });
    if (req.user.role !== 'superadmin' && !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Accès refusé (rôle insuffisant)' });
    }
    next();
  };
}

export const isManagementRole = (role) => ['superadmin', 'admin', 'support', 'editor'].includes(role);

export const isSuperAdmin = (role) => role === 'superadmin';

export function requireRawAccess(req,res,next){
  if(req.lang==='raw' && !isManagementRole(req.user?.role))return res.status(403).json({message:'Accès refusé.'});
  next();
}


export function optionalAuth(req,res,next) {
  if(!req.headers.authorization) return next();
  return auth(req,res,next);
}
