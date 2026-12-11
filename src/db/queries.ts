import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  inspectionItems,
  inspectionPhotos,
  inspectionReports,
  userRoles,
  users,
  vehicles,
} from './schema.ts';
import { computeInspectionSummary, type ItemStatus } from '../lib/inspection.ts';
import type { VehicleType } from '../lib/control-points.ts';

export interface ReportPhotoPayload {
  mimeType: string;
  dataBase64: string;
  caption?: string;
}

export interface CreateReportItemPayload {
  pointKey: string;
  category: string;
  label: string;
  status: ItemStatus;
  note?: string;
  photos?: ReportPhotoPayload[];
}

export interface CreateReportPayload {
  vehicleId: number;
  odometer: number | null;
  coupledPlate: string;
  generalNotes: string;
  items: CreateReportItemPayload[];
}

export async function getUserProfile(uid: string) {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!user) return null;

    const roles = await db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userUid, uid));

    const roleList = roles.map((r) => r.role);
    return {
      ...user,
      roles: roleList,
      isAdmin: roleList.includes('admin'),
    };
  } catch (error) {
    console.error('Failed to load user profile:', error);
    throw new Error('Impossible de charger le profil utilisateur.', { cause: error });
  }
}

export async function updateUserProfile(
  uid: string,
  data: { displayName: string; phone: string; licenseNumber: string; depot: string },
) {
  try {
    const [updated] = await db
      .update(users)
      .set({
        displayName: data.displayName.trim(),
        phone: data.phone.trim(),
        licenseNumber: data.licenseNumber.trim(),
        depot: data.depot.trim(),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();

    return updated;
  } catch (error) {
    console.error('Failed to update user profile:', error);
    throw new Error('Impossible de mettre à jour le profil.', { cause: error });
  }
}

export async function listTeamMembers() {
  try {
    const allUsers = await db.select().from(users).orderBy(asc(users.createdAt));
    const allRoles = await db.select().from(userRoles);

    const rolesByUid = new Map<string, string[]>();
    for (const row of allRoles) {
      const current = rolesByUid.get(row.userUid) || [];
      current.push(row.role);
      rolesByUid.set(row.userUid, current);
    }

    return allUsers.map((u) => {
      const roles = rolesByUid.get(u.uid) || ['driver'];
      return {
        ...u,
        roles,
        isAdmin: roles.includes('admin'),
      };
    });
  } catch (error) {
    console.error('Failed to list team members:', error);
    throw new Error('Impossible de charger la liste des utilisateurs.', { cause: error });
  }
}

export async function setUserAdminRole(targetUid: string, makeAdmin: boolean) {
  try {
    return await db.transaction(async (tx) => {
      const [targetUser] = await tx
        .select()
        .from(users)
        .where(eq(users.uid, targetUid))
        .limit(1);

      if (!targetUser) {
        throw new Error('NOT_FOUND');
      }

      if (makeAdmin) {
        await tx
          .insert(userRoles)
          .values({ userUid: targetUid, role: 'admin' })
          .onConflictDoNothing();
      } else {
        const [{ count }] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(userRoles)
          .where(eq(userRoles.role, 'admin'));

        if (count <= 1) {
          throw new Error('LAST_ADMIN');
        }

        await tx
          .delete(userRoles)
          .where(and(eq(userRoles.userUid, targetUid), eq(userRoles.role, 'admin')));
      }

      const roles = await tx
        .select({ role: userRoles.role })
        .from(userRoles)
        .where(eq(userRoles.userUid, targetUid));

      const roleList = roles.map((r) => r.role);
      return {
        ...targetUser,
        roles: roleList,
        isAdmin: roleList.includes('admin'),
      };
    });
  } catch (error) {
    if (error instanceof Error && (error.message === 'NOT_FOUND' || error.message === 'LAST_ADMIN')) {
      throw error;
    }
    console.error('Failed to update user role:', error);
    throw new Error('Impossible de modifier le rôle de cet utilisateur.', { cause: error });
  }
}

export async function listVehicles(includeInactive = false) {
  try {
    if (includeInactive) {
      return await db
        .select()
        .from(vehicles)
        .orderBy(desc(vehicles.active), asc(vehicles.vehicleType), asc(vehicles.name));
    }
    return await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.active, true))
      .orderBy(asc(vehicles.vehicleType), asc(vehicles.name));
  } catch (error) {
    console.error('Failed to list vehicles:', error);
    throw new Error('Impossible de charger les véhicules de la flotte.', { cause: error });
  }
}

export async function createVehicle(
  data: {
    name: string;
    plate: string;
    vehicleType: VehicleType;
    brand: string;
    year: number | null;
    lastOdometer: number | null;
  },
  createdBy: string,
) {
  try {
    const [created] = await db
      .insert(vehicles)
      .values({
        name: data.name.trim(),
        plate: data.plate.trim().toUpperCase(),
        vehicleType: data.vehicleType,
        brand: data.brand.trim(),
        year: data.year,
        lastOdometer: data.lastOdometer,
        active: true,
        createdBy,
      })
      .returning();
    return created;
  } catch (error: unknown) {
    const pgCode = (error as { code?: string; cause?: { code?: string } })?.code ||
      (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      throw new Error('DUPLICATE_PLATE');
    }
    console.error('Failed to create vehicle:', error);
    throw new Error('Impossible d’ajouter ce véhicule.', { cause: error });
  }
}

export async function updateVehicle(
  id: number,
  data: Partial<{
    name: string;
    plate: string;
    vehicleType: VehicleType;
    brand: string;
    year: number | null;
    lastOdometer: number | null;
    active: boolean;
  }>,
) {
  try {
    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) patch.name = data.name.trim();
    if (data.plate !== undefined) patch.plate = data.plate.trim().toUpperCase();
    if (data.vehicleType !== undefined) patch.vehicleType = data.vehicleType;
    if (data.brand !== undefined) patch.brand = data.brand.trim();
    if (data.year !== undefined) patch.year = data.year;
    if (data.lastOdometer !== undefined) patch.lastOdometer = data.lastOdometer;
    if (data.active !== undefined) patch.active = data.active;

    const [updated] = await db
      .update(vehicles)
      .set(patch)
      .where(eq(vehicles.id, id))
      .returning();
    return updated || null;
  } catch (error: unknown) {
    const pgCode = (error as { code?: string; cause?: { code?: string } })?.code ||
      (error as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === '23505') {
      throw new Error('DUPLICATE_PLATE');
    }
    console.error('Failed to update vehicle:', error);
    throw new Error('Impossible de modifier ce véhicule.', { cause: error });
  }
}

export async function deleteVehicle(id: number) {
  try {
    const [deleted] = await db.delete(vehicles).where(eq(vehicles.id, id)).returning();
    return deleted || null;
  } catch (error) {
    console.error('Failed to delete vehicle:', error);
    throw new Error('Impossible de supprimer ce véhicule.', { cause: error });
  }
}

export async function bulkImportVehicles(
  rows: Array<{
    name: string;
    plate: string;
    vehicleType: VehicleType;
    brand: string;
    year: number | null;
    lastOdometer: number | null;
  }>,
  createdBy: string,
) {
  try {
    let importedCount = 0;
    for (const row of rows) {
      const inserted = await db
        .insert(vehicles)
        .values({
          name: row.name.trim(),
          plate: row.plate.trim().toUpperCase(),
          vehicleType: row.vehicleType,
          brand: row.brand.trim(),
          year: row.year,
          lastOdometer: row.lastOdometer,
          active: true,
          createdBy,
        })
        .onConflictDoNothing({ target: vehicles.plate })
        .returning({ id: vehicles.id });

      if (inserted.length > 0) importedCount += 1;
    }
    return { importedCount, skippedCount: rows.length - importedCount };
  } catch (error) {
    console.error('Failed to import vehicles:', error);
    throw new Error('Impossible d’importer le fichier CSV des véhicules.', { cause: error });
  }
}

export async function listReportsForUser(uid: string, isAdmin: boolean, limit = 100) {
  try {
    const query = db
      .select({
        id: inspectionReports.id,
        vehicleId: inspectionReports.vehicleId,
        vehicleNameSnapshot: inspectionReports.vehicleNameSnapshot,
        vehiclePlateSnapshot: inspectionReports.vehiclePlateSnapshot,
        vehicleTypeSnapshot: inspectionReports.vehicleTypeSnapshot,
        createdBy: inspectionReports.createdBy,
        driverNameSnapshot: inspectionReports.driverNameSnapshot,
        odometer: inspectionReports.odometer,
        coupledPlate: inspectionReports.coupledPlate,
        generalNotes: inspectionReports.generalNotes,
        outcome: inspectionReports.outcome,
        okCount: inspectionReports.okCount,
        minorCount: inspectionReports.minorCount,
        criticalCount: inspectionReports.criticalCount,
        naCount: inspectionReports.naCount,
        totalPoints: inspectionReports.totalPoints,
        createdAt: inspectionReports.createdAt,
      })
      .from(inspectionReports);

    const rows = isAdmin
      ? await query.orderBy(desc(inspectionReports.createdAt)).limit(limit)
      : await query
          .where(eq(inspectionReports.createdBy, uid))
          .orderBy(desc(inspectionReports.createdAt))
          .limit(limit);

    if (rows.length === 0) return [];

    const reportIds = rows.map((r) => r.id);
    const photoCounts = await db
      .select({
        reportId: inspectionPhotos.reportId,
        count: sql<number>`count(*)::int`,
      })
      .from(inspectionPhotos)
      .where(inArray(inspectionPhotos.reportId, reportIds))
      .groupBy(inspectionPhotos.reportId);

    const countByReport = new Map<number, number>();
    for (const row of photoCounts) {
      countByReport.set(row.reportId, row.count);
    }

    return rows.map((r) => ({
      ...r,
      photoCount: countByReport.get(r.id) || 0,
    }));
  } catch (error) {
    console.error('Failed to list inspection reports:', error);
    throw new Error('Impossible de charger les rapports de ronde.', { cause: error });
  }
}

export async function getReportDetailForUser(reportId: number, uid: string, isAdmin: boolean) {
  try {
    const [report] = await db
      .select()
      .from(inspectionReports)
      .where(eq(inspectionReports.id, reportId))
      .limit(1);

    if (!report) return { status: 'not_found' as const };
    if (!isAdmin && report.createdBy !== uid) {
      return { status: 'forbidden' as const };
    }

    const items = await db
      .select()
      .from(inspectionItems)
      .where(eq(inspectionItems.reportId, reportId))
      .orderBy(asc(inspectionItems.sortOrder), asc(inspectionItems.id));

    const photos = await db
      .select()
      .from(inspectionPhotos)
      .where(eq(inspectionPhotos.reportId, reportId))
      .orderBy(asc(inspectionPhotos.id));

    const photosByItemId = new Map<number, typeof photos>();
    for (const photo of photos) {
      const list = photosByItemId.get(photo.itemId) || [];
      list.push(photo);
      photosByItemId.set(photo.itemId, list);
    }

    return {
      status: 'ok' as const,
      report: {
        ...report,
        items: items.map((item) => ({
          ...item,
          photos: photosByItemId.get(item.id) || [],
        })),
      },
    };
  } catch (error) {
    console.error('Failed to get report detail:', error);
    throw new Error('Impossible de charger le détail du rapport.', { cause: error });
  }
}

export async function createInspectionReport(
  uid: string,
  driverName: string,
  payload: CreateReportPayload,
) {
  try {
    return await db.transaction(async (tx) => {
      const [vehicle] = await tx
        .select()
        .from(vehicles)
        .where(eq(vehicles.id, payload.vehicleId))
        .limit(1);

      if (!vehicle) {
        throw new Error('VEHICLE_NOT_FOUND');
      }

      const summary = computeInspectionSummary(payload.items);

      const [report] = await tx
        .insert(inspectionReports)
        .values({
          vehicleId: vehicle.id,
          vehicleNameSnapshot: vehicle.name,
          vehiclePlateSnapshot: vehicle.plate,
          vehicleTypeSnapshot: vehicle.vehicleType,
          createdBy: uid,
          driverNameSnapshot: driverName,
          odometer: payload.odometer,
          coupledPlate: payload.coupledPlate.trim().toUpperCase(),
          generalNotes: payload.generalNotes.trim(),
          outcome: summary.outcome,
          okCount: summary.okCount,
          minorCount: summary.minorCount,
          criticalCount: summary.criticalCount,
          naCount: summary.naCount,
          totalPoints: summary.totalPoints,
        })
        .returning();

      for (let i = 0; i < payload.items.length; i += 1) {
        const item = payload.items[i];
        const [insertedItem] = await tx
          .insert(inspectionItems)
          .values({
            reportId: report.id,
            pointKey: item.pointKey,
            category: item.category,
            label: item.label,
            status: item.status,
            note: (item.note || '').trim(),
            sortOrder: i,
          })
          .returning();

        if (item.photos && item.photos.length > 0) {
          for (const photo of item.photos) {
            await tx.insert(inspectionPhotos).values({
              reportId: report.id,
              itemId: insertedItem.id,
              pointKey: item.pointKey,
              mimeType: photo.mimeType,
              dataBase64: photo.dataBase64,
              caption: (photo.caption || '').trim(),
            });
          }
        }
      }

      if (payload.odometer !== null && (vehicle.lastOdometer === null || payload.odometer > vehicle.lastOdometer)) {
        await tx
          .update(vehicles)
          .set({ lastOdometer: payload.odometer })
          .where(eq(vehicles.id, vehicle.id));
      }

      return report;
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'VEHICLE_NOT_FOUND') {
      throw error;
    }
    console.error('Failed to create inspection report:', error);
    throw new Error('Impossible d’enregistrer la ronde d’inspection.', { cause: error });
  }
}

export interface UpdateReportPayload {
  odometer: number | null;
  coupledPlate: string;
  generalNotes: string;
  items: CreateReportItemPayload[];
}

export async function updateInspectionReport(
  reportId: number,
  uid: string,
  isAdmin: boolean,
  payload: UpdateReportPayload,
) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(inspectionReports)
        .where(eq(inspectionReports.id, reportId))
        .limit(1);

      if (!existing) {
        return { status: 'not_found' as const };
      }

      if (!isAdmin && existing.createdBy !== uid) {
        return { status: 'forbidden' as const };
      }

      const summary = computeInspectionSummary(payload.items);

      const [updatedReport] = await tx
        .update(inspectionReports)
        .set({
          odometer: payload.odometer,
          coupledPlate: payload.coupledPlate.trim().toUpperCase(),
          generalNotes: payload.generalNotes.trim(),
          outcome: summary.outcome,
          okCount: summary.okCount,
          minorCount: summary.minorCount,
          criticalCount: summary.criticalCount,
          naCount: summary.naCount,
          totalPoints: summary.totalPoints,
        })
        .where(eq(inspectionReports.id, reportId))
        .returning();

      // Remove previous photos before replacing checklist items
      await tx.delete(inspectionPhotos).where(eq(inspectionPhotos.reportId, reportId));
      await tx.delete(inspectionItems).where(eq(inspectionItems.reportId, reportId));

      for (let i = 0; i < payload.items.length; i += 1) {
        const item = payload.items[i];
        const [insertedItem] = await tx
          .insert(inspectionItems)
          .values({
            reportId,
            pointKey: item.pointKey,
            category: item.category,
            label: item.label,
            status: item.status,
            note: (item.note || '').trim(),
            sortOrder: i,
          })
          .returning();

        if (item.photos && item.photos.length > 0) {
          for (const photo of item.photos) {
            await tx.insert(inspectionPhotos).values({
              reportId,
              itemId: insertedItem.id,
              pointKey: item.pointKey,
              mimeType: photo.mimeType,
              dataBase64: photo.dataBase64,
              caption: (photo.caption || '').trim(),
            });
          }
        }
      }

      if (payload.odometer !== null) {
        const [vehicle] = await tx
          .select()
          .from(vehicles)
          .where(eq(vehicles.id, existing.vehicleId))
          .limit(1);

        if (vehicle && (vehicle.lastOdometer === null || payload.odometer > vehicle.lastOdometer)) {
          await tx
            .update(vehicles)
            .set({ lastOdometer: payload.odometer })
            .where(eq(vehicles.id, vehicle.id));
        }
      }

      return { status: 'ok' as const, report: updatedReport };
    });
  } catch (error) {
    console.error('Failed to update inspection report:', error);
    throw new Error('Impossible de modifier ce rapport.', { cause: error });
  }
}

export async function deleteReportWithPhotos(reportId: number) {
  try {
    return await db.transaction(async (tx) => {
      // Delete a report's photos explicitly before deleting items and the report row.
      await tx.delete(inspectionPhotos).where(eq(inspectionPhotos.reportId, reportId));
      await tx.delete(inspectionItems).where(eq(inspectionItems.reportId, reportId));
      const [deleted] = await tx
        .delete(inspectionReports)
        .where(eq(inspectionReports.id, reportId))
        .returning();
      return deleted || null;
    });
  } catch (error) {
    console.error('Failed to delete report:', error);
    throw new Error('Impossible de supprimer ce rapport.', { cause: error });
  }
}

export async function getDashboardStats(uid: string, isAdmin: boolean) {
  try {
    const reports = await listReportsForUser(uid, isAdmin, 200);
    const total = reports.length;
    const conforme = reports.filter((r) => r.outcome === 'conforme').length;
    const minor = reports.filter((r) => r.outcome === 'anomalie_mineure').length;
    const critical = reports.filter((r) => r.outcome === 'non_conforme').length;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayCount = reports.filter((r) => new Date(r.createdAt) >= startOfToday).length;

    const complianceRate = total > 0 ? Math.round((conforme / total) * 100) : 100;

    return {
      total,
      conforme,
      anomalies: minor + critical,
      minor,
      critical,
      todayCount,
      complianceRate,
      recentReports: reports.slice(0, 6),
    };
  } catch (error) {
    console.error('Failed to compute dashboard stats:', error);
    throw new Error('Impossible de calculer les statistiques.', { cause: error });
  }
}
