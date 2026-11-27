import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db } from './db.ts';

const JWT_SECRET = process.env.JWT_SECRET || 'anaya-handloom-boutique-dev-secret-2026';

export interface AuthUser {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  username: string | null;
  role: 'customer' | 'admin';
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function verifyToken(token: string): { sub: number; role: string } | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { sub?: number | string; role?: string };
    if (!decoded || typeof decoded.sub === 'undefined') return null;
    return {
      sub: Number(decoded.sub),
      role: String(decoded.role || 'customer'),
    };
  } catch {
    return null;
  }
}

function fetchUserById(id: number): AuthUser | null {
  const row = db
    .prepare('SELECT id, name, email, phone, username, role FROM users WHERE id = ?')
    .get(id) as AuthUser | undefined;
  return row || null;
}

export function authenticateOptional(req: AuthRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const payload = verifyToken(token);
    if (payload) {
      const user = fetchUserById(payload.sub);
      if (user) {
        req.user = user;
      }
    }
  }
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid token.' });
    return;
  }
  const user = fetchUserById(payload.sub);
  if (!user) {
    res.status(401).json({ error: 'User account no longer exists.' });
    return;
  }
  req.user = user;
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}
