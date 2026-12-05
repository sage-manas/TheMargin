// HTTP API v1 request and response shapes (docs/api/API_CONTRACT.md). The
// API validates requests with these; the site's client parses responses.
import { z } from "zod";
import { SaveSchema } from "./save.ts";
import { SettingsSchema } from "./settings.ts";

export const ERROR_CODES = [
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "EMAIL_TAKEN",
  "SAVE_CONFLICT",
  "UNSUPPORTED_SAVE_VERSION",
  "RATE_LIMITED",
  "RESET_LINK_INVALID",
  "INTERNAL",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const ErrorEnvelopeSchema = z.object({
  error: z.object({ code: z.enum(ERROR_CODES), message: z.string(), details: z.record(z.string(), z.unknown()).default({}) }),
});
export type ErrorEnvelope = z.infer<typeof ErrorEnvelopeSchema>;

const email = z.string().trim().toLowerCase().email().max(254);
export const DisplayNameSchema = z.string().trim().min(1).max(32);

export const RegisterRequestSchema = z.object({
  email,
  // Length is what matters (NIST 800-63B); no composition rules.
  password: z.string().min(10).max(200),
  displayName: DisplayNameSchema,
});
export const LoginRequestSchema = z.object({ email, password: z.string().min(1).max(200) });

/** Password reset (API_CONTRACT.md): the link carries a one-time token. */
export const PasswordForgotRequestSchema = z.object({ email });
export const PasswordResetRequestSchema = z.object({
  token: z.string().regex(/^[\w-]{43}$/),
  password: RegisterRequestSchema.shape.password,
});

export const UserSchema = z.object({ id: z.string().uuid(), email: z.string(), displayName: z.string(), avatar: z.string().nullable() });
export type User = z.infer<typeof UserSchema>;

export const SessionResponseSchema = z.object({ user: UserSchema.nullable(), csrfToken: z.string() });
export type SessionResponse = z.infer<typeof SessionResponseSchema>;

/** Deleting an account asks for its password again (API_CONTRACT.md). */
export const DeleteAccountRequestSchema = z.object({ password: z.string().min(1).max(200) });

/** GET /me/export: everything stored about the account (the privacy page's "download your data"). */
export const AccountExportSchema = z.object({
  exportedAt: z.string(),
  account: z.object({ email: z.string(), displayName: z.string(), avatar: z.string().nullable(), createdAt: z.string() }),
  sessions: z.array(z.object({ createdAt: z.string(), expiresAt: z.string(), userAgent: z.string().nullable() })),
  saves: z.array(z.object({ slot: z.string(), saveVersion: z.number(), revision: z.number(), updatedAt: z.string(), payload: z.unknown() })),
  settings: z.unknown().nullable(),
  chapters: z.array(z.object({ chapterId: z.string(), status: z.string(), completedAt: z.string().nullable() })),
  achievements: z.array(z.object({ code: z.string(), title: z.string(), unlockedAt: z.string() })),
  passwordResets: z.array(z.object({ createdAt: z.string(), expiresAt: z.string(), usedAt: z.string().nullable() })),
});
export type AccountExport = z.infer<typeof AccountExportSchema>;

export const ProfilePatchSchema = z
  .object({ displayName: DisplayNameSchema.optional(), avatar: z.string().regex(/^[a-z0-9_-]{1,32}$/).nullable().optional() })
  .refine((p) => Object.keys(p).length > 0, "Nothing to change");

/** The server's revision counts accepted cloud writes; it is not the save's own `revision`. */
export const CloudSaveSchema = z.object({ revision: z.number().int().positive(), save: SaveSchema, updatedAt: z.string() });
export type CloudSave = z.infer<typeof CloudSaveSchema>;

export const PutSaveRequestSchema = z.object({
  /** The cloud revision this save was based on; null when the client has never synced. */
  baseRevision: z.number().int().positive().nullable(),
  save: SaveSchema,
});
export type PutSaveRequest = z.infer<typeof PutSaveRequestSchema>;
export const PutSaveResponseSchema = z.object({ revision: z.number().int().positive() });
/** A conflict loser kept server-side (SAVE_SCHEMA §5); the last 5 are kept. */
export const BackupSaveRequestSchema = z.object({ save: SaveSchema });
export const BACKUPS_KEPT = 5;
/** `details` of a SAVE_CONFLICT error. */
export const SaveConflictDetailsSchema = z.object({ server: CloudSaveSchema });

export const ChapterStatusSchema = z.enum(["locked", "available", "in_progress", "completed"]);
export const ProgressionSchema = z.array(
  z.object({ chapterId: z.string(), title: z.string(), status: ChapterStatusSchema, completedAt: z.string().nullable() }),
);
export type Progression = z.infer<typeof ProgressionSchema>;

export const AchievementListSchema = z.array(
  z.object({ code: z.string(), title: z.string(), description: z.string(), unlockedAt: z.string().nullable() }),
);

export const SettingsResponseSchema = SettingsSchema;

/**
 * Error reports from browsers (TDD §6b): the site's own errors, the engine
 * failing to start, and the game's error lines. No user identity is sent or
 * kept; the path has no query string.
 */
export const CLIENT_ERROR_SOURCES = ["site", "engine", "game"] as const;
export const ClientErrorReportSchema = z.object({
  source: z.enum(CLIENT_ERROR_SOURCES),
  message: z.string().min(1).max(500),
  stack: z.string().max(4000).optional(),
  path: z.string().max(200).regex(/^\/[^?#]*$/),
  release: z.string().max(40).regex(/^[\w.-]+$/),
});
export type ClientErrorReport = z.infer<typeof ClientErrorReportSchema>;
export const ClientErrorsRequestSchema = z.object({ reports: z.array(ClientErrorReportSchema).min(1).max(10) });
export type ClientErrorsRequest = z.infer<typeof ClientErrorsRequestSchema>;
