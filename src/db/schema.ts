import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  uid: text('uid').primaryKey(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  phone: text('phone').notNull().default(''),
  licenseNumber: text('license_number').notNull().default(''),
  depot: text('depot').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userRoles = pgTable(
  'user_roles',
  {
    id: serial('id').primaryKey(),
    userUid: text('user_uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    role: text('role').notNull(), // 'admin' | 'driver'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    userRoleUnique: uniqueIndex('user_roles_uid_role_idx').on(table.userUid, table.role),
  }),
);

export const vehicles = pgTable('vehicles', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  plate: text('plate').notNull().unique(),
  vehicleType: text('vehicle_type').notNull(), // 'Tracteur' | 'Porteur' | 'Remorque' | 'Semi-remorque'
  brand: text('brand').notNull().default(''),
  year: integer('year'),
  lastOdometer: integer('last_odometer'),
  active: boolean('active').notNull().default(true),
  createdBy: text('created_by').references(() => users.uid, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const inspectionReports = pgTable('inspection_reports', {
  id: serial('id').primaryKey(),
  vehicleId: integer('vehicle_id')
    .notNull()
    .references(() => vehicles.id, { onDelete: 'cascade' }),
  vehicleNameSnapshot: text('vehicle_name_snapshot').notNull(),
  vehiclePlateSnapshot: text('vehicle_plate_snapshot').notNull(),
  vehicleTypeSnapshot: text('vehicle_type_snapshot').notNull(),
  createdBy: text('created_by')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  driverNameSnapshot: text('driver_name_snapshot').notNull(),
  odometer: integer('odometer'),
  coupledPlate: text('coupled_plate').notNull().default(''),
  generalNotes: text('general_notes').notNull().default(''),
  outcome: text('outcome').notNull(), // 'conforme' | 'anomalie_mineure' | 'non_conforme'
  okCount: integer('ok_count').notNull().default(0),
  minorCount: integer('minor_count').notNull().default(0),
  criticalCount: integer('critical_count').notNull().default(0),
  naCount: integer('na_count').notNull().default(0),
  totalPoints: integer('total_points').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const inspectionItems = pgTable('inspection_items', {
  id: serial('id').primaryKey(),
  reportId: integer('report_id')
    .notNull()
    .references(() => inspectionReports.id, { onDelete: 'cascade' }),
  pointKey: text('point_key').notNull(),
  category: text('category').notNull(),
  label: text('label').notNull(),
  status: text('status').notNull(), // 'ok' | 'minor' | 'critical' | 'na'
  note: text('note').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const inspectionPhotos = pgTable('inspection_photos', {
  id: serial('id').primaryKey(),
  reportId: integer('report_id')
    .notNull()
    .references(() => inspectionReports.id, { onDelete: 'cascade' }),
  itemId: integer('item_id')
    .notNull()
    .references(() => inspectionItems.id, { onDelete: 'cascade' }),
  pointKey: text('point_key').notNull(),
  mimeType: text('mime_type').notNull().default('image/jpeg'),
  dataBase64: text('data_base64').notNull(),
  caption: text('caption').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  roles: many(userRoles),
  reports: many(inspectionReports),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, {
    fields: [userRoles.userUid],
    references: [users.uid],
  }),
}));

export const vehiclesRelations = relations(vehicles, ({ many }) => ({
  reports: many(inspectionReports),
}));

export const inspectionReportsRelations = relations(inspectionReports, ({ one, many }) => ({
  vehicle: one(vehicles, {
    fields: [inspectionReports.vehicleId],
    references: [vehicles.id],
  }),
  driver: one(users, {
    fields: [inspectionReports.createdBy],
    references: [users.uid],
  }),
  items: many(inspectionItems),
  photos: many(inspectionPhotos),
}));

export const inspectionItemsRelations = relations(inspectionItems, ({ one, many }) => ({
  report: one(inspectionReports, {
    fields: [inspectionItems.reportId],
    references: [inspectionReports.id],
  }),
  photos: many(inspectionPhotos),
}));

export const inspectionPhotosRelations = relations(inspectionPhotos, ({ one }) => ({
  report: one(inspectionReports, {
    fields: [inspectionPhotos.reportId],
    references: [inspectionReports.id],
  }),
  item: one(inspectionItems, {
    fields: [inspectionPhotos.itemId],
    references: [inspectionItems.id],
  }),
}));
