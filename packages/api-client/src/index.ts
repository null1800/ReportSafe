import { z } from 'zod';

export interface ApiClientConfig {
  /** API origin, e.g. http://localhost:3001. Paths add /api/v1 automatically. */
  baseUrl: string;
  getAuthToken?: () => string | null;
  timeoutMs?: number;
}

export const ReportStatusSchema = z.enum(['new', 'in_progress', 'resolved', 'rejected']);
export const ReportCategorySchema = z.enum([
  'theft', 'assault', 'drugs', 'vandalism', 'suspicious_activity', 'gender_based_violence', 'other',
]);
export type ReportCategory = z.infer<typeof ReportCategorySchema>;

export const LocationPrivacySchema = z.enum(['exact', 'area']);
export type LocationPrivacy = z.infer<typeof LocationPrivacySchema>;

export const SubmitReportBodySchema = z.object({
  category: ReportCategorySchema,
  description: z.string().trim().min(10).max(5000),
  areaCode: z.string().trim().min(2).max(64),
  locationLabel: z.string().trim().max(240).optional(),
  exactLocation: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    accuracyMeters: z.number().min(0).max(10000).optional(),
    capturedAt: z.string().datetime().optional(),
  }).optional(),
});
export type SubmitReportBody = z.infer<typeof SubmitReportBodySchema>;
export const AreaSchema = z.object({ code: z.string(), name: z.string(), centroidLat: z.number().nullable(), centroidLng: z.number().nullable() });
export type Area = z.infer<typeof AreaSchema>;
export const EvidenceReceiptSchema = z.object({ id: z.string().uuid(), mimeType: z.string(), sizeBytes: z.number(), sha256: z.string(), processingStatus: z.string(), createdAt: z.string().datetime() });
export type EvidenceReceipt = z.infer<typeof EvidenceReceiptSchema>;

const IsoDate = z.string().datetime();
export const ReportReceiptSchema = z.object({
  publicReference: z.string(), recoverySecret: z.string(), status: ReportStatusSchema,
  areaCode: z.string(), createdAt: IsoDate, warning: z.string().optional(),
});
export type ReportReceipt = z.infer<typeof ReportReceiptSchema>;

const ReportSchema = z.object({
  id: z.string().uuid().optional(),
  publicReference: z.string(), category: ReportCategorySchema, description: z.string(),
  status: ReportStatusSchema, areaCode: z.string().nullable().optional(),
  stationId: z.string().uuid().nullable().optional(), createdAt: IsoDate, updatedAt: IsoDate,
});
const StatusHistorySchema = z.object({
  id: z.string().uuid(), oldStatus: ReportStatusSchema.nullable(), newStatus: ReportStatusSchema,
  reason: z.string().nullable(), changedAt: IsoDate,
});
const MessageSchema = z.object({
  id: z.string().uuid(), senderType: z.enum(['reporter', 'officer']), body: z.string(), createdAt: IsoDate,
});
export const CitizenReportResponseSchema = z.object({
  report: ReportSchema.extend({ id: z.string().optional() }),
  statusHistory: z.array(StatusHistorySchema), messages: z.array(MessageSchema),
});
export type CitizenReportResponse = z.infer<typeof CitizenReportResponseSchema>;

export const OfficerReportSchema = ReportSchema.extend({ id: z.string().uuid(), stationId: z.string().uuid().nullable() });
export type OfficerReport = z.infer<typeof OfficerReportSchema>;
export const OfficerReportDetailSchema = z.object({
  report: OfficerReportSchema,
  statusHistory: z.array(z.object({
    id: z.string().uuid(), oldStatus: ReportStatusSchema.nullable(), newStatus: ReportStatusSchema,
    reason: z.string().nullable(), changedBy: z.string().uuid().nullable().optional(), changedAt: IsoDate,
  })),
  messages: z.array(z.object({
    id: z.string().uuid(), senderType: z.enum(['reporter', 'officer']), officerId: z.string().uuid().nullable().optional(),
    body: z.string(), createdAt: IsoDate,
  })),
});
export type OfficerReportDetail = z.infer<typeof OfficerReportDetailSchema>;
export const OfficerExactLocationSchema = z.object({
  exactLocation: z.object({
    reportId: z.string().uuid(),
    latitude: z.number(),
    longitude: z.number(),
    accuracyMeters: z.number().nullable(),
    capturedAt: IsoDate.nullable(),
    createdAt: IsoDate,
    locationLabel: z.string().nullable(),
  }),
});

export const AlertSchema = z.object({
  id: z.string().uuid(), title: z.string(), message: z.string(), targetArea: z.string(),
  expiresAt: IsoDate.nullable(), createdAt: IsoDate,
});
export type Alert = z.infer<typeof AlertSchema>;
const OfficerAlertSchema = AlertSchema.extend({
  status: z.enum(['draft', 'approved', 'published', 'expired', 'cancelled', 'rejected']), createdBy: z.string().uuid().nullable().optional(),
  approvedBy: z.string().uuid().nullable().optional(),
});
export type OfficerAlert = z.infer<typeof OfficerAlertSchema>;
export const AuditLogSchema = z.object({
  id: z.string().uuid(), actorId: z.string(), actorType: z.string(), action: z.string(),
  resourceType: z.string(), resourceId: z.string(), outcome: z.string(),
  metadata: z.unknown().nullable(), createdAt: IsoDate,
});
export const AuditLogsResponseSchema = z.object({ logs: z.array(AuditLogSchema), total: z.number().int().nonnegative() });
export type AuditLog = z.infer<typeof AuditLogSchema>;

export const OfficerLoginBodySchema = z.object({ email: z.string().email(), password: z.string().min(1), totpCode: z.string().regex(/^\d{6}$/).optional() });
export const OfficerTokenSchema = z.object({
  token: z.string(), officer: z.object({
    id: z.string().uuid(), name: z.string(), badgeNumber: z.string(), email: z.string().email(),
    role: z.enum(['SYSTEM_ADMIN','PROVINCIAL_COMMANDER','DISTRICT_COMMANDER','STATION_SUPERVISOR','INVESTIGATING_OFFICER','AUDITOR','officer','supervisor','admin']), stationId: z.string().uuid().nullable(),
  }),
});

export const OfficerProfileSchema = z.object({
  officer: z.object({
    id: z.string().uuid(),
    name: z.string(),
    badgeNumber: z.string(),
    email: z.string().email(),
    role: z.enum(['SYSTEM_ADMIN','PROVINCIAL_COMMANDER','DISTRICT_COMMANDER','STATION_SUPERVISOR','INVESTIGATING_OFFICER','AUDITOR','officer','supervisor','admin']),
    stationId: z.string().uuid().nullable(),
    active: z.boolean(),
    hasTotp: z.boolean(),
    createdAt: IsoDate,
  }),
});
export type OfficerProfile = z.infer<typeof OfficerProfileSchema>;

export const TotpSetupResponseSchema = z.object({
  secret: z.string(),
  otpauthUri: z.string(),
  qrCodeDataUrl: z.string(),
  setupToken: z.string(),
  expiresInSeconds: z.number(),
});
export type TotpSetupResponse = z.infer<typeof TotpSetupResponseSchema>;

export const TotpVerifyResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});
export type TotpVerifyResponse = z.infer<typeof TotpVerifyResponseSchema>;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = 'ApiError';
  }
}

async function request<T>(config: ApiClientConfig, method: string, path: string, options: {
  body?: unknown; schema: z.ZodType<T>; auth?: boolean; citizenSession?: string;
}): Promise<T> {
  const base = config.baseUrl.replace(/\/$/, '');
  const url = `${base}/api/v1${path}`;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.auth) {
    const token = config.getAuthToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  if (options.citizenSession) headers['x-report-session'] = options.citizenSession;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), config.timeoutMs ?? 30_000);
  let response: Response;
  try {
    response = await fetch(url, {
      method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body), signal: controller.signal,
    });
  } finally { clearTimeout(timeoutId); }
  if (!response.ok) {
    let code = 'UNKNOWN_ERROR'; let message = `HTTP ${response.status}`;
    try { const json = await response.json(); code = json?.code ?? code; message = json?.message ?? message; } catch { /* ignore */ }
    if (response.status === 429) { code = 'RATE_LIMITED'; message = 'Too many requests. Please wait a short moment before trying again.'; }
    throw new ApiError(response.status, code, message);
  }
  return options.schema.parse(await response.json());
}

export function createCitizenClient(config: ApiClientConfig) {
  let session: { publicReference: string; recoverySecret: string; token: string } | null = null;
  const exchange = async (publicReference: string, recoverySecret: string) => {
    const result = await request(config, 'POST', '/reports/session', {
      body: { publicReference, recoverySecret },
      schema: z.object({ sessionToken: z.string(), expiresInSeconds: z.number(), publicReference: z.string() }),
    });
    session = { publicReference, recoverySecret, token: result.sessionToken };
    return result.sessionToken;
  };
  const withSession = async <T>(publicReference: string, recoverySecret: string, call: (token: string) => Promise<T>) => {
    let token = session?.publicReference === publicReference && session.recoverySecret === recoverySecret
      ? session.token : await exchange(publicReference, recoverySecret);
    try { return await call(token); }
    catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      token = await exchange(publicReference, recoverySecret);
      return call(token);
    }
  };
  return {
    submitReport(body: SubmitReportBody) {
      return request(config, 'POST', '/reports', { body, schema: ReportReceiptSchema });
    },
    getAreas() {
      return request(config, 'GET', '/areas', { schema: z.object({ areas: z.array(AreaSchema) }) }).then((result) => result.areas);
    },
    uploadEvidence(publicReference: string, recoverySecret: string, file: { uri: string; name: string; type: string }) {
      return withSession(publicReference, recoverySecret, async (token) => {
        const form = new FormData();
        form.append('file', { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), config.timeoutMs ?? 30_000);
        let response: Response;
        try {
          response = await fetch(`${config.baseUrl.replace(/\/$/, '')}/api/v1/reports/me/evidence`, {
            method: 'POST', headers: { Accept: 'application/json', 'x-report-session': token }, body: form, signal: controller.signal,
          });
        } finally { clearTimeout(timeoutId); }
        if (!response.ok) {
          let message = `HTTP ${response.status}`;
          try { message = (await response.json())?.message ?? message; } catch { /* ignore */ }
          throw new ApiError(response.status, 'EVIDENCE_UPLOAD_FAILED', message);
        }
        return z.object({ evidence: EvidenceReceiptSchema }).parse(await response.json()).evidence;
      });
    },
    getReportStatus(publicReference: string, recoverySecret: string) {
      return withSession(publicReference, recoverySecret, (token) => request(config, 'GET', '/reports/me', {
        schema: CitizenReportResponseSchema, citizenSession: token,
      }));
    },
    sendMessage(publicReference: string, recoverySecret: string, body: string) {
      return withSession(publicReference, recoverySecret, (token) => request(config, 'POST', '/reports/me/messages', {
        body: { body }, schema: z.object({ message: MessageSchema }), citizenSession: token,
      }));
    },
    getAlerts(areaCode?: string) {
      const params = areaCode ? `?areaCode=${encodeURIComponent(areaCode)}` : '';
      return request(config, 'GET', `/alerts${params}`, { schema: z.object({ alerts: z.array(AlertSchema) }) })
        .then((result) => result.alerts);
    },
  };
}

export function createOfficerClient(config: ApiClientConfig) {
  return {
    login(email: string, password: string, totpCode?: string) {
      return request(config, 'POST', '/officers/login', { body: { email, password, totpCode }, schema: OfficerTokenSchema });
    },
    logout() {
      return request(config, 'POST', '/officers/logout', { schema: z.object({ revoked: z.boolean() }), auth: true });
    },
    listReports(filters?: { status?: z.infer<typeof ReportStatusSchema>; category?: ReportCategory; stationId?: string; limit?: number; offset?: number }) {
      const params = new URLSearchParams(Object.entries(filters ?? {}).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
      return request(config, 'GET', `/officers/reports${params.size ? `?${params}` : ''}`, {
        schema: z.object({ reports: z.array(OfficerReportSchema) }), auth: true,
      });
    },
    getReport(id: string) {
      return request(config, 'GET', `/officers/reports/${encodeURIComponent(id)}`, { schema: OfficerReportDetailSchema, auth: true });
    },
    getExactLocation(id: string) {
      return request(config, 'GET', `/officers/reports/${encodeURIComponent(id)}/exact-location`, {
        schema: OfficerExactLocationSchema,
        auth: true,
      }).then((result) => result.exactLocation);
    },
    updateReportStatus(id: string, status: z.infer<typeof ReportStatusSchema>, reason: string) {
      return request(config, 'PATCH', `/officers/reports/${encodeURIComponent(id)}/status`, {
        body: { status, reason }, schema: z.object({ report: z.object({ id: z.string().uuid(), publicReference: z.string(), status: ReportStatusSchema, updatedAt: IsoDate }) }), auth: true,
      });
    },
    assignReport(id: string, officerId: string, reason: string) {
      return request(config, 'POST', `/officers/reports/${encodeURIComponent(id)}/assign`, {
        body: { officerId, reason },
        schema: z.object({ assignment: z.object({ id: z.string().uuid(), reportId: z.string().uuid(), assignedOfficerId: z.string().uuid().nullable(), assignmentStatus: z.string() }) }),
        auth: true,
      });
    },
    escalateReport(id: string, destination: 'station' | 'district' | 'province', reason: string, destinationUnitId?: string) {
      return request(config, 'POST', `/officers/reports/${encodeURIComponent(id)}/escalate`, {
        body: { destination, reason, destinationUnitId },
        schema: z.object({ escalated: z.boolean(), destination: z.enum(['station', 'district', 'province']) }),
        auth: true,
      });
    },
    replyToReport(id: string, body: string) {
      return request(config, 'POST', `/officers/reports/${encodeURIComponent(id)}/messages`, {
        body: { body }, schema: z.object({ message: z.object({ id: z.string().uuid(), body: z.string(), senderType: z.enum(['reporter', 'officer']), createdAt: IsoDate }) }), auth: true,
      });
    },
    listOfficerAlerts() {
      return request(config, 'GET', '/officers/alerts', { schema: z.object({ alerts: z.array(OfficerAlertSchema) }), auth: true }).then((r) => r.alerts);
    },
    createAlert(input: { title: string; message: string; targetArea: string; expiresAt?: string }) {
      return request(config, 'POST', '/officers/alerts', { body: input, schema: z.object({ alert: OfficerAlertSchema }), auth: true });
    },
    approveAlert(id: string) {
      return request(config, 'POST', `/officers/alerts/${encodeURIComponent(id)}/approve`, { schema: z.object({ alert: OfficerAlertSchema }), auth: true });
    },
    rejectAlert(id: string) {
      return request(config, 'POST', `/officers/alerts/${encodeURIComponent(id)}/reject`, { schema: z.object({ alert: OfficerAlertSchema }), auth: true });
    },
    getAuditLogs(filters?: { limit?: number; offset?: number; action?: string; from?: string; to?: string }) {
      const params = new URLSearchParams(Object.entries(filters ?? {}).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
      return request(config, 'GET', `/officers/audit-logs${params.size ? `?${params}` : ''}`, { schema: AuditLogsResponseSchema, auth: true });
    },
    validateInvite(token: string) {
      return request(config, 'GET', `/invites/${encodeURIComponent(token)}/validate`, { schema: z.object({}).passthrough() });
    },
    redeemInvite(token: string, input: { password: string }) {
      return request(config, 'POST', `/invites/${encodeURIComponent(token)}/redeem`, { body: input, schema: OfficerTokenSchema });
    },
    getProfile() {
      return request(config, 'GET', '/officers/me', { schema: OfficerProfileSchema, auth: true });
    },
    setup2fa() {
      return request(config, 'POST', '/officers/2fa/setup', { schema: TotpSetupResponseSchema, auth: true });
    },
    verify2fa(input: { totpCode: string; setupToken?: string }) {
      return request(config, 'POST', '/officers/2fa/verify', { body: input, schema: TotpVerifyResponseSchema, auth: true });
    },
    disable2fa(input: { password: string; totpCode?: string }) {
      return request(config, 'POST', '/officers/2fa/disable', { body: input, schema: TotpVerifyResponseSchema, auth: true });
    },
  };
}

export type { z as Zod };
