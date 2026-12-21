import { sql } from 'drizzle-orm';
import { sqliteTable, text, integer, uniqueIndex, index } from 'drizzle-orm/sqlite-core';

// ─── Exploration Templates ─────────────────────────────────────────────────────
// Reusable config-driven templates for physical exploration data collection.
// System templates (is_system=true) are seeded and delete-protected.
// Config is stored as a JSON string matching TemplateConfig schema.

export const explorationTemplates = sqliteTable('exploration_templates', {
  id: text('id').primaryKey(),
  professionalId: text('professional_id').references(() => users.id), // null for system templates
  slug: text('slug').unique().notNull(),
  name: text('name').notNull(),
  description: text('description'),
  config: text('config').notNull(), // JSON string — TemplateConfig
  isSystem: integer('is_system', { mode: 'boolean' }).notNull().default(false),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

export type ExplorationTemplate = typeof explorationTemplates.$inferSelect;
export type NewExplorationTemplate = typeof explorationTemplates.$inferInsert;

// ─── Clinical Notes ─────────────────────────────────────────────────────────────
// Free-text clinical observations attached to patient records.
// Independent of exploration templates — serves as a clinical-history log.

export const clinicalNotes = sqliteTable('clinical_notes', {
  id: text('id').primaryKey(),
  patientId: text('patient_id')
    .references(() => users.id)
    .notNull(),
  professionalId: text('professional_id')
    .references(() => users.id)
    .notNull(),
  date: text('date').notNull(), // ISO 8601 date (YYYY-MM-DD)
  content: text('content').notNull(),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(datetime('now'))`),
}, (table) => ({
  patientIdx: index('clinical_notes_patient_idx').on(table.patientId),
}));

export type ClinicalNote = typeof clinicalNotes.$inferSelect;
export type NewClinicalNote = typeof clinicalNotes.$inferInsert;

// ─── Users ────────────────────────────────────────────────────────────────────

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').unique().notNull(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  role: text('role', { enum: ['patient', 'professional'] }).notNull(),
  avatar: text('avatar'),

  // Patient profile fields
  dateOfBirth: text('date_of_birth'),
  gender: text('gender'),
  address: text('address'),
  notes: text('notes'),

  // Professional-only fields
  title: text('title'),
  clinicName: text('clinic_name'),

  // Email verification (source of truth for login gating)
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  emailVerifiedAt: text('email_verified_at'),

  // Bumped on password reset; session JWTs carry it as `sv` and are rejected on mismatch
  sessionVersion: integer('session_version').notNull().default(0),

  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
}, (table) => ({
  roleIdx: index('users_role_idx').on(table.role),
}));

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

// ─── Appointments ─────────────────────────────────────────────────────────────

export const appointments = sqliteTable('appointments', {
  id: text('id').primaryKey(),
  patientId: text('patient_id')
    .references(() => users.id)
    .notNull(),
  professionalId: text('professional_id')
    .references(() => users.id)
    .notNull(),
  treatmentType: text('treatment_type').notNull(),
  treatmentTypeId: text('treatment_type_id'),
  date: text('date').notNull(),             // ISO 8601 date (YYYY-MM-DD)
  startTime: text('start_time').notNull(),   // HH:mm
  endTime: text('end_time').notNull(),       // HH:mm
  status: text('status', {
    enum: ['pending', 'confirmed', 'cancelled', 'completed'],
  }).notNull(),
  notes: text('notes'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
}, (table) => ({
  professionalDateIdx: index('appointments_professional_date_idx').on(table.professionalId, table.date),
  patientIdx: index('appointments_patient_idx').on(table.patientId),
}));

export type Appointment = typeof appointments.$inferSelect;
export type NewAppointment = typeof appointments.$inferInsert;

// ─── Availability (Professional Schedule) ─────────────────────────────────────

export const availability = sqliteTable('availability', {
  id: text('id').primaryKey(),
  professionalId: text('professional_id')
    .references(() => users.id)
    .notNull(),

  // Regular weekly rule: dayOfWeek 0-6 (null if it's a specific-date exception)
  dayOfWeek: integer('day_of_week'),
  // Specific date override (e.g. holiday or extra day)
  specificDate: text('specific_date'),

  startTime: text('start_time').notNull(), // HH:mm
  endTime: text('end_time').notNull(),     // HH:mm

  isAvailable: integer('is_available', { mode: 'boolean' }).notNull(),
  type: text('type', {
    enum: ['regular', 'break', 'blocked'],
  })
    .notNull()
    .default('regular'),

  label: text('label'), // e.g. "Lunch", "Team Meeting"
}, (table) => ({
  professionalIdx: index('availability_professional_idx').on(table.professionalId),
}));

export type Availability = typeof availability.$inferSelect;
export type NewAvailability = typeof availability.$inferInsert;

// ─── Treatment Types ──────────────────────────────────────────────────────────

export const treatmentTypes = sqliteTable('treatment_types', {
  id: text('id').primaryKey(),
  professionalId: text('professional_id')
    .references(() => users.id)
    .notNull(),
  name: text('name').notNull(),
  duration: integer('duration').notNull(), // minutes
  description: text('description'),
  price: integer('price'), // cents (optional for future use)
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  category: text('category'),
  sortOrder: integer('sort_order'),
}, (table) => ({
  uniqueNamePerProfessional: uniqueIndex('unique_prof_name').on(table.professionalId, table.name),
}));

export type TreatmentType = typeof treatmentTypes.$inferSelect;

// ─── Explorations ─────────────────────────────────────────────────────────────
// Physical exploration records for patients — lazy-created on first save.
// appointmentId is intentionally omitted per approved architecture.

export const explorations = sqliteTable('explorations', {
  id: text('id').primaryKey(),
  patientId: text('patient_id')
    .references(() => users.id)
    .notNull(),
  professionalId: text('professional_id')
    .references(() => users.id)
    .notNull(),
  skinEvaluation: text('skin_evaluation'), // JSON string (legacy)
  facialAnalysis: text('facial_analysis'), // JSON string (legacy)
  templateId: text('template_id').references(() => explorationTemplates.id), // FK to v2 template
  responses: text('responses'), // JSON string — template-driven responses (v2)
  notes: text('notes'),
  date: text('date').notNull(), // ISO 8601 date (YYYY-MM-DD)
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(datetime('now'))`),
}, (table) => ({
  patientIdx: index('explorations_patient_idx').on(table.patientId),
}));

export type Exploration = typeof explorations.$inferSelect;
export type NewExploration = typeof explorations.$inferInsert;

// ─── Exploration Photos ────────────────────────────────────────────────────────

export const explorationPhotos = sqliteTable('exploration_photos', {
  id: text('id').primaryKey(),
  explorationId: text('exploration_id')
    .references(() => explorations.id)
    .notNull(),
  url: text('url').notNull(),
  angle: text('angle', {
    enum: ['front', 'left', 'right', 'up', 'down'],
  }).notNull(),
  originalName: text('original_name'),
  mimeType: text('mime_type'),
  fileSize: integer('file_size'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

export type ExplorationPhoto = typeof explorationPhotos.$inferSelect;
export type NewExplorationPhoto = typeof explorationPhotos.$inferInsert;

// ─── Medical Histories ─────────────────────────────────────────────────────────
// Patient medical history stored as JSON text columns to match the UI shape.
// Follows the same pattern as explorations JSON columns.

export const medicalHistories = sqliteTable('medical_histories', {
  id: text('id').primaryKey(),
  patientId: text('patient_id')
    .references(() => users.id)
    .notNull()
    .unique(), // one medical history per patient
  allergies: text('allergies'), // JSON string[]
  medications: text('medications'), // JSON string[]
  conditions: text('conditions'), // JSON string[]
  previousTreatments: text('previous_treatments'), // JSON string[]
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

// ─── Verification Tokens ────────────────────────────────────────────────────────

export const verificationTokens = sqliteTable('verification_tokens', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  type: text('type', { enum: ['email_verification', 'password_reset'] }).notNull(),
  token: text('token').notNull().unique(),
  expiresAt: text('expires_at').notNull(),
  usedAt: text('used_at'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

export type VerificationToken = typeof verificationTokens.$inferSelect;
export type NewVerificationToken = typeof verificationTokens.$inferInsert;

// ─── Rate Limits ────────────────────────────────────────────────────────────────
// Fixed-window counters for auth endpoints (see lib/security/rate-limit.ts).
// One row per key; times are epoch milliseconds. Expired rows are purged opportunistically.

export const rateLimits = sqliteTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  windowStart: integer('window_start').notNull(),
  expiresAt: integer('expires_at').notNull(),
});

export type RateLimit = typeof rateLimits.$inferSelect;

export type MedicalHistory = typeof medicalHistories.$inferSelect;
export type NewMedicalHistory = typeof medicalHistories.$inferInsert;

// ─── Settings ───────────────────────────────────────────────────────────────────
// Generic key/value app settings (e.g. key 'deposit_amount', value '17000').
// A missing row means "use the code default" (see lib/payment/config.ts).

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

export type Setting = typeof settings.$inferSelect;
