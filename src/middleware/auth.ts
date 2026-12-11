import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq, sql } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users, userRoles } from '../db/schema.ts';

export type AppRole = 'admin' | 'driver';

export interface AuthUserContext {
  uid: string;
  email: string;
  displayName: string;
  roles: AppRole[];
  isAdmin: boolean;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  appUser?: AuthUserContext;
}

async function syncUserAndRoles(decoded: DecodedIdToken): Promise<AuthUserContext> {
  const uid = decoded.uid;
  const email = (decoded.email || '').toLowerCase();
  const fallbackName =
    decoded.name || (email ? email.split('@')[0].replace(/[._-]+/g, ' ') : 'Chauffeur');

  return await db.transaction(async (tx) => {
    const existingUsers = await tx.select().from(users).where(eq(users.uid, uid)).limit(1);
    let userRecord = existingUsers[0];

    if (!userRecord) {
      const [{ count }] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(users);

      const isFirstAccountEver = count === 0;

      const inserted = await tx
        .insert(users)
        .values({
          uid,
          email: email || `${uid}@rondepl.local`,
          displayName: fallbackName,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: email || `${uid}@rondepl.local`,
            updatedAt: new Date(),
          },
        })
        .returning();

      userRecord = inserted[0];

      // New sign-ups always receive 'driver'; the first account ever also receives 'admin'.
      await tx
        .insert(userRoles)
        .values({ userUid: uid, role: 'driver' })
        .onConflictDoNothing();

      if (isFirstAccountEver) {
        await tx
          .insert(userRoles)
          .values({ userUid: uid, role: 'admin' })
          .onConflictDoNothing();
      }
    }

    const roleRows = await tx
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userUid, uid));

    const roles = roleRows
      .map((r) => r.role)
      .filter((r): r is AppRole => r === 'admin' || r === 'driver');

    if (roles.length === 0) {
      await tx
        .insert(userRoles)
        .values({ userUid: uid, role: 'driver' })
        .onConflictDoNothing();
      roles.push('driver');
    }

    return {
      uid: userRecord.uid,
      email: userRecord.email,
      displayName: userRecord.displayName,
      roles,
      isAdmin: roles.includes('admin'),
    };
  });
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentification requise.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Jeton d’authentification manquant.' });
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decodedToken;
    req.appUser = await syncUserAndRoles(decodedToken);
    next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    return res.status(401).json({ error: 'Session expirée ou jeton invalide.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  if (!req.appUser?.isAdmin) {
    return res.status(403).json({
      error: 'Action réservée au gestionnaire de flotte (rôle administrateur).',
    });
  }
  next();
};
