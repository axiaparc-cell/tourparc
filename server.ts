import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { requireAuth, requireAdmin, type AuthRequest } from './src/middleware/auth.ts';
import {
  bulkImportVehicles,
  createInspectionReport,
  createVehicle,
  deleteReportWithPhotos,
  deleteVehicle,
  getDashboardStats,
  getReportDetailForUser,
  getUserProfile,
  listReportsForUser,
  listTeamMembers,
  listVehicles,
  setUserAdminRole,
  updateInspectionReport,
  updateUserProfile,
  updateVehicle,
} from './src/db/queries.ts';
import { VEHICLE_TYPES, type VehicleType } from './src/lib/control-points.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const vehicleTypeSchema = z.enum(VEHICLE_TYPES as [VehicleType, ...VehicleType[]]);

const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères.').max(120),
  phone: z.string().trim().max(40).default(''),
  licenseNumber: z.string().trim().max(80).default(''),
  depot: z.string().trim().max(120).default(''),
});

const vehicleCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  plate: z.string().trim().min(3).max(32),
  vehicleType: vehicleTypeSchema,
  brand: z.string().trim().max(80).default(''),
  year: z.number().int().min(1980).max(2035).nullable().default(null),
  lastOdometer: z.number().int().min(0).max(9999999).nullable().default(null),
});

const vehicleUpdateSchema = vehicleCreateSchema.partial().extend({
  active: z.boolean().optional(),
});

const photoSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  dataBase64: z
    .string()
    .min(20)
    .max(2_200_000, 'Photo trop volumineuse.')
    .refine((val) => val.startsWith('data:image/'), 'Format d’image invalide.'),
  caption: z.string().max(240).optional().default(''),
});

const reportCreateSchema = z.object({
  vehicleId: z.number().int().positive(),
  odometer: z.number().int().min(0).max(9999999).nullable().default(null),
  coupledPlate: z.string().max(32).optional().default(''),
  generalNotes: z.string().max(2000).optional().default(''),
  items: z
    .array(
      z.object({
        pointKey: z.string().min(1).max(80),
        category: z.string().min(1).max(120),
        label: z.string().min(1).max(240),
        status: z.enum(['ok', 'minor', 'critical', 'na']),
        note: z.string().max(1000).optional().default(''),
        photos: z.array(photoSchema).max(3).optional().default([]),
      }),
    )
    .min(1)
    .max(60),
});

const reportUpdateSchema = reportCreateSchema.omit({ vehicleId: true });

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '18mb' }));

  // Current user profile & roles
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await getUserProfile(req.appUser!.uid);
      if (!profile) {
        return res.status(404).json({ error: 'Profil introuvable.' });
      }
      res.json(profile);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides.' });
    }
    try {
      const updated = await updateUserProfile(req.appUser!.uid, parsed.data);
      const profile = await getUserProfile(req.appUser!.uid);
      res.json(profile || updated);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // Dashboard summary scoped to role (driver = own rounds, admin = all rounds)
  app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
    try {
      const [stats, activeVehicles] = await Promise.all([
        getDashboardStats(req.appUser!.uid, req.appUser!.isAdmin),
        listVehicles(false),
      ]);
      res.json({ stats, vehicles: activeVehicles });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // Fleet vehicles
  app.get('/api/vehicles', requireAuth, async (req: AuthRequest, res) => {
    try {
      const includeInactive = req.query.includeInactive === 'true' && req.appUser!.isAdmin;
      const rows = await listVehicles(includeInactive);
      res.json(rows);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.post('/api/vehicles', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const parsed = vehicleCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Véhicule invalide.' });
    }
    try {
      const created = await createVehicle(parsed.data, req.appUser!.uid);
      res.status(201).json(created);
    } catch (error) {
      if ((error as Error).message === 'DUPLICATE_PLATE') {
        return res.status(409).json({ error: 'Cette immatriculation existe déjà dans la flotte.' });
      }
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.post('/api/vehicles/import', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const schema = z.object({ vehicles: z.array(vehicleCreateSchema).min(1).max(200) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Format d’import invalide.' });
    }
    try {
      const result = await bulkImportVehicles(parsed.data.vehicles, req.appUser!.uid);
      res.status(201).json(result);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.patch('/api/vehicles/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Identifiant de véhicule invalide.' });
    }
    const parsed = vehicleUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides.' });
    }
    try {
      const updated = await updateVehicle(id, parsed.data);
      if (!updated) {
        return res.status(404).json({ error: 'Véhicule introuvable.' });
      }
      res.json(updated);
    } catch (error) {
      if ((error as Error).message === 'DUPLICATE_PLATE') {
        return res.status(409).json({ error: 'Cette immatriculation est déjà utilisée.' });
      }
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.delete('/api/vehicles/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Identifiant de véhicule invalide.' });
    }
    try {
      const deleted = await deleteVehicle(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Véhicule introuvable.' });
      }
      res.json({ deletedId: deleted.id });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // Inspection reports (RBAC: drivers see own, admins see all; delete is admin-only)
  app.get('/api/reports', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listReportsForUser(req.appUser!.uid, req.appUser!.isAdmin);
      res.json(rows);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.get('/api/reports/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Identifiant de rapport invalide.' });
    }
    try {
      const result = await getReportDetailForUser(id, req.appUser!.uid, req.appUser!.isAdmin);
      if (result.status === 'not_found') {
        return res.status(404).json({ error: 'Rapport introuvable.' });
      }
      if (result.status === 'forbidden') {
        return res.status(403).json({ error: 'Accès non autorisé à ce rapport.' });
      }
      res.json(result.report);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.post('/api/reports', requireAuth, async (req: AuthRequest, res) => {
    const parsed = reportCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Données de ronde incomplètes.',
      });
    }
    try {
      const created = await createInspectionReport(
        req.appUser!.uid,
        req.appUser!.displayName,
        parsed.data,
      );
      res.status(201).json(created);
    } catch (error) {
      if ((error as Error).message === 'VEHICLE_NOT_FOUND') {
        return res.status(404).json({ error: 'Véhicule sélectionné introuvable.' });
      }
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.patch('/api/reports/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Identifiant de rapport invalide.' });
    }
    const parsed = reportUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Données de modification incomplètes.',
      });
    }
    try {
      const result = await updateInspectionReport(
        id,
        req.appUser!.uid,
        req.appUser!.isAdmin,
        parsed.data,
      );
      if (result.status === 'not_found') {
        return res.status(404).json({ error: 'Rapport introuvable.' });
      }
      if (result.status === 'forbidden') {
        return res.status(403).json({ error: 'Accès non autorisé pour modifier ce rapport.' });
      }
      res.json(result.report);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.delete('/api/reports/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Identifiant de rapport invalide.' });
    }
    try {
      const deleted = await deleteReportWithPhotos(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Rapport introuvable.' });
      }
      res.json({ deletedId: deleted.id });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // Team & roles management (admin-only)
  app.get('/api/users', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
    try {
      const members = await listTeamMembers();
      res.json(members);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.patch('/api/users/:uid/admin', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const parsed = z.object({ isAdmin: z.boolean() }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Paramètre de rôle invalide.' });
    }
    try {
      const updated = await setUserAdminRole(req.params.uid, parsed.data.isAdmin);
      res.json(updated);
    } catch (error) {
      if ((error as Error).message === 'NOT_FOUND') {
        return res.status(404).json({ error: 'Utilisateur introuvable.' });
      }
      if ((error as Error).message === 'LAST_ADMIN') {
        return res.status(400).json({
          error: 'Impossible de retirer le dernier gestionnaire de flotte.',
        });
      }
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RondePL server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
