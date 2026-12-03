import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createCitizenClient, createOfficerClient } from './index';

const NOW = '2026-11-27T10:00:00.000Z';
const REF = 'RS-7K4M-92QX';
const SECRET = '7K4M-92QX-FNJR-8P3K';
const UUID = '22222222-2222-4222-8222-222222222222';
const STATION = '33333333-3333-4333-8333-333333333333';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const config = { baseUrl: 'http://localhost:3001/', getAuthToken: () => 'officer-jwt' };

afterEach(() => vi.unstubAllGlobals());

describe('API client HTTP contracts', () => {
  it('submits citizen report with the backend body and parses receipt', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ publicReference: REF, recoverySecret: SECRET, status: 'new', areaCode: 'MATERO', createdAt: NOW, warning: 'Save your recoverySecret now.' }, 201));
    vi.stubGlobal('fetch', fetchMock);
    const result = await createCitizenClient(config).submitReport({ category: 'theft', description: 'A bicycle was taken outside the market.', areaCode: 'MATERO', exactLocation: { latitude: -15, longitude: 28, accuracyMeters: 12, capturedAt: NOW } });
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/v1/reports', expect.objectContaining({ method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ category: 'theft', description: 'A bicycle was taken outside the market.', areaCode: 'MATERO', exactLocation: { latitude: -15, longitude: 28, accuracyMeters: 12, capturedAt: NOW } }) }));
    expect(result.publicReference).toBe(REF);
  });

  it('exchanges citizen credentials, then uses the session header to load report', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ sessionToken: 'citizen-session', expiresInSeconds: 900, publicReference: REF }))
      .mockResolvedValueOnce(json({ report: { publicReference: REF, category: 'theft', description: 'A bicycle was taken outside the market.', status: 'new', areaCode: 'MATERO', createdAt: NOW, updatedAt: NOW }, statusHistory: [], messages: [] }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await createCitizenClient(config).getReportStatus(REF, SECRET);
    expect(fetchMock).toHaveBeenNthCalledWith(1, 'http://localhost:3001/api/v1/reports/session', expect.objectContaining({ method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ publicReference: REF, recoverySecret: SECRET }) }));
    expect(fetchMock).toHaveBeenNthCalledWith(2, 'http://localhost:3001/api/v1/reports/me', expect.objectContaining({ method: 'GET', headers: { Accept: 'application/json', 'x-report-session': 'citizen-session' }, body: undefined }));
    expect(result.report.publicReference).toBe(REF);
  });

  it('re-exchanges once after a rejected citizen session and sends message body', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ sessionToken: 'old', expiresInSeconds: 900, publicReference: REF }))
      .mockResolvedValueOnce(json({ message: 'expired' }, 401))
      .mockResolvedValueOnce(json({ sessionToken: 'new', expiresInSeconds: 900, publicReference: REF }))
      .mockResolvedValueOnce(json({ message: { id: UUID, senderType: 'reporter', body: 'More details', createdAt: NOW } }, 201));
    vi.stubGlobal('fetch', fetchMock);
    const result = await createCitizenClient(config).sendMessage(REF, SECRET, 'More details');
    expect(fetchMock).toHaveBeenNthCalledWith(4, 'http://localhost:3001/api/v1/reports/me/messages', expect.objectContaining({ method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'x-report-session': 'new' }, body: JSON.stringify({ body: 'More details' }) }));
    expect(result.message.body).toBe('More details');
  });

  it('gets area alerts with areaCode and parses actual alert fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ alerts: [{ id: UUID, title: 'Market notice', message: 'Use the well-lit entrance after dark.', targetArea: 'MATERO', expiresAt: null, createdAt: NOW }] }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await createCitizenClient(config).getAlerts('MATERO');
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/v1/alerts?areaCode=MATERO', expect.objectContaining({ method: 'GET', headers: { Accept: 'application/json' } }));
    expect(result[0]?.targetArea).toBe('MATERO');
  });

  it('logs in with email and password and parses officer', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ token: 'jwt', officer: { id: UUID, name: 'Officer A', badgeNumber: 'ZP-1', email: 'a@example.com', role: 'officer', stationId: STATION } }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await createOfficerClient(config).login('a@example.com', 'pw');
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:3001/api/v1/officers/login', expect.objectContaining({ method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ email: 'a@example.com', password: 'pw' }) }));
    expect(result.officer.name).toBe('Officer A');
  });

  it('supports same-origin API requests when no API origin is configured', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ reports: [] }));
    vi.stubGlobal('fetch', fetchMock);
    await createOfficerClient({ ...config, baseUrl: '' }).listReports();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/officers/reports', expect.objectContaining({ method: 'GET' }));
  });

  it('lists, creates and approves officer alerts through their actual routes', async () => {
    const alert = { id: UUID, title: 'Night patrols', message: 'Use the market entrance.', targetArea: 'MATERO', expiresAt: null, createdAt: NOW, createdBy: UUID, approvedBy: null, status: 'draft' };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ alerts: [alert] }))
      .mockResolvedValueOnce(json({ alert }, 201))
      .mockResolvedValueOnce(json({ alert: { ...alert, approvedBy: UUID, status: 'published' } }));
    vi.stubGlobal('fetch', fetchMock);
    const client = createOfficerClient(config);
    const listedAlerts = await client.listOfficerAlerts();
    expect(listedAlerts[0]?.id).toBe(UUID);
    expect((await client.createAlert({ title: 'Night patrols', message: 'Use the market entrance.', targetArea: 'MATERO' })).alert.id).toBe(UUID);
    await client.approveAlert(UUID);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:3001/api/v1/officers/alerts');
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(expect.objectContaining({ method: 'GET', headers: expect.objectContaining({ Authorization: 'Bearer officer-jwt' }), body: undefined }));
    expect(fetchMock.mock.calls[1]?.[0]).toBe('http://localhost:3001/api/v1/officers/alerts');
    expect(fetchMock.mock.calls[1]?.[1]).toEqual(expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ Authorization: 'Bearer officer-jwt' }), body: JSON.stringify({ title: 'Night patrols', message: 'Use the market entrance.', targetArea: 'MATERO' }) }));
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`http://localhost:3001/api/v1/officers/alerts/${UUID}/approve`);
    expect(fetchMock.mock.calls[2]?.[1]).toEqual(expect.objectContaining({ method: 'POST', headers: { Accept: 'application/json', Authorization: 'Bearer officer-jwt' }, body: undefined }));
  });

  it('calls reject and parses its response, and lists filtered audit logs', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ message: 'Not found' }, 404)).mockResolvedValueOnce(json({ message: 'Not found' }, 404));
    vi.stubGlobal('fetch', fetchMock);
    const client = createOfficerClient(config);
    await expect(client.rejectAlert(UUID)).rejects.toMatchObject({ status: 404 });
    await expect(client.getAuditLogs()).rejects.toMatchObject({ status: 404 });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`http://localhost:3001/api/v1/officers/alerts/${UUID}/reject`);
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(expect.objectContaining({ method: 'POST', headers: { Accept: 'application/json', Authorization: 'Bearer officer-jwt' }, body: undefined }));
    expect(fetchMock.mock.calls[1]?.[0]).toBe('http://localhost:3001/api/v1/officers/audit-logs');
    expect(fetchMock.mock.calls[1]?.[1]).toEqual(expect.objectContaining({ method: 'GET', headers: expect.objectContaining({ Authorization: 'Bearer officer-jwt' }) }));
  });

  it('parses reject and audit-log response schemas', async () => {
    const alert = { id: UUID, title: 'Night patrols', message: 'Use the market entrance.', targetArea: 'MATERO', expiresAt: null, createdAt: NOW, createdBy: UUID, approvedBy: null, status: 'rejected' };
    const log = { id: UUID, actorId: UUID, actorType: 'officer', action: 'alert_reject', resourceType: 'alert', resourceId: UUID, outcome: 'SUCCESS', metadata: null, createdAt: NOW };
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ alert })).mockResolvedValueOnce(json({ logs: [log], total: 1 }));
    vi.stubGlobal('fetch', fetchMock);
    const client = createOfficerClient(config);
    expect((await client.rejectAlert(UUID)).alert.status).toBe('rejected');
    expect((await client.getAuditLogs({ limit: 10, offset: 20, action: 'alert_reject' })).logs).toHaveLength(1);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`http://localhost:3001/api/v1/officers/audit-logs?limit=10&offset=20&action=alert_reject`);
  });

  it('validates and redeems invitations through the shared client', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ valid: true, alreadyUsed: false, officer: { name: 'Officer A', role: 'officer' } }))
      .mockResolvedValueOnce(json({ token: 'jwt', officer: { id: UUID, name: 'Officer A', badgeNumber: 'ZP-1', email: 'a@example.com', role: 'officer', stationId: STATION } }));
    vi.stubGlobal('fetch', fetchMock);
    const client = createOfficerClient(config);
    expect((await client.validateInvite('invite token')).valid).toBe(true);
    expect((await client.redeemInvite('invite token', { password: 'pw' })).token).toBe('jwt');
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:3001/api/v1/invites/invite%20token/validate');
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(expect.objectContaining({ method: 'GET' }));
    expect(fetchMock.mock.calls[1]?.[0]).toBe('http://localhost:3001/api/v1/invites/invite%20token/redeem');
    expect(fetchMock.mock.calls[1]?.[1]).toEqual(expect.objectContaining({ method: 'POST', body: JSON.stringify({ password: 'pw' }) }));
  });

  it('lists reports with real filters and bearer auth, parsing {reports}', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ reports: [{ id: UUID, publicReference: REF, category: 'theft', description: 'A bicycle was taken outside the market.', status: 'new', areaCode: 'MATERO', stationId: STATION, createdAt: NOW, updatedAt: NOW }] }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await createOfficerClient(config).listReports({ status: 'new', stationId: STATION, limit: 20, offset: 40 });
    expect(fetchMock).toHaveBeenCalledWith(`http://localhost:3001/api/v1/officers/reports?status=new&stationId=${STATION}&limit=20&offset=40`, expect.objectContaining({ method: 'GET', headers: { Accept: 'application/json', Authorization: 'Bearer officer-jwt' } }));
    expect(result.reports[0]?.id).toBe(UUID);
  });

  it('gets, updates, and replies to reports by UUID using backend wrappers', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ report: { id: UUID, publicReference: REF, category: 'theft', description: 'A bicycle was taken outside the market.', status: 'new', areaCode: 'MATERO', stationId: STATION, createdAt: NOW, updatedAt: NOW }, statusHistory: [], messages: [] }))
      .mockResolvedValueOnce(json({ report: { id: UUID, publicReference: REF, status: 'resolved', updatedAt: NOW } }))
      .mockResolvedValueOnce(json({ message: { id: UUID, senderType: 'officer', body: 'Thanks', createdAt: NOW } }, 201));
    vi.stubGlobal('fetch', fetchMock);
    const client = createOfficerClient(config);
    expect((await client.getReport(UUID)).report.id).toBe(UUID);
    await client.updateReportStatus(UUID, 'resolved', 'Verified with witnesses');
    expect((await client.replyToReport(UUID, 'Thanks')).message.body).toBe('Thanks');
    expect(fetchMock.mock.calls[0]).toEqual([`http://localhost:3001/api/v1/officers/reports/${UUID}`, expect.objectContaining({ method: 'GET', headers: { Accept: 'application/json', Authorization: 'Bearer officer-jwt' }, body: undefined })]);
    expect(fetchMock.mock.calls[1]).toEqual([`http://localhost:3001/api/v1/officers/reports/${UUID}/status`, expect.objectContaining({ method: 'PATCH', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: 'Bearer officer-jwt' }, body: JSON.stringify({ status: 'resolved', reason: 'Verified with witnesses' }) })]);
    expect(fetchMock.mock.calls[2]).toEqual([`http://localhost:3001/api/v1/officers/reports/${UUID}/messages`, expect.objectContaining({ method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: 'Bearer officer-jwt' }, body: JSON.stringify({ body: 'Thanks' }) })]);
  });

  it('loads restricted exact-location metadata for authorized report details', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({
      exactLocation: {
        reportId: UUID,
        latitude: -15.3875,
        longitude: 28.3228,
        accuracyMeters: 8,
        capturedAt: NOW,
        createdAt: NOW,
        locationLabel: 'Matero, Lusaka, Lusaka Province',
      },
    }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await createOfficerClient(config).getExactLocation(UUID);

    expect(fetchMock).toHaveBeenCalledWith(
      `http://localhost:3001/api/v1/officers/reports/${UUID}/exact-location`,
      expect.objectContaining({
        method: 'GET',
        headers: { Accept: 'application/json', Authorization: 'Bearer officer-jwt' },
      })
    );
    expect(result.capturedAt).toBe(NOW);
  });

  it('throws on malformed successful response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ alerts: [{ id: 'bad' }] })));
    await expect(createCitizenClient(config).getAlerts()).rejects.toThrow();
  });

  it('surfaces API rejection errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ code: 'UNAUTHORIZED', message: 'No access' }, 401)));
    await expect(createOfficerClient(config).listReports()).rejects.toMatchObject<ApiError>({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('supports 2FA setup, verify, and disable flows', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ officer: { id: UUID, name: 'Officer Mwape', badgeNumber: 'ZP-1044', email: 'officer@reportsafe.zm', role: 'officer', stationId: STATION, active: true, hasTotp: false, createdAt: NOW } }))
      .mockResolvedValueOnce(json({ secret: 'JBSWY3DPEHPK3PXP', otpauthUri: 'otpauth://totp/ReportSafe:officer%40reportsafe.zm?secret=JBSWY3DPEHPK3PXP&issuer=ReportSafe', qrCodeDataUrl: 'data:image/png;base64,abc', setupToken: 'signed-token', expiresInSeconds: 600 }))
      .mockResolvedValueOnce(json({ success: true, message: 'Authenticator enrollment complete' }))
      .mockResolvedValueOnce(json({ success: true, message: 'Two-factor authentication disabled' }));
    vi.stubGlobal('fetch', fetchMock);

    const client = createOfficerClient(config);

    const profile = await client.getProfile();
    expect(profile.officer.hasTotp).toBe(false);

    const setup = await client.setup2fa();
    expect(setup.secret).toBe('JBSWY3DPEHPK3PXP');
    expect(setup.qrCodeDataUrl).toBe('data:image/png;base64,abc');

    const verify = await client.verify2fa({ totpCode: '123456', setupToken: setup.setupToken });
    expect(verify.success).toBe(true);

    const disable = await client.disable2fa({ password: 'secretpassword', totpCode: '123456' });
    expect(disable.success).toBe(true);

    expect(fetchMock).toHaveBeenNthCalledWith(1, 'http://localhost:3001/api/v1/officers/me', expect.objectContaining({ method: 'GET', headers: expect.objectContaining({ Authorization: 'Bearer officer-jwt' }) }));
    expect(fetchMock).toHaveBeenNthCalledWith(2, 'http://localhost:3001/api/v1/officers/2fa/setup', expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ Authorization: 'Bearer officer-jwt' }) }));
    expect(fetchMock).toHaveBeenNthCalledWith(3, 'http://localhost:3001/api/v1/officers/2fa/verify', expect.objectContaining({ method: 'POST', body: JSON.stringify({ totpCode: '123456', setupToken: 'signed-token' }) }));
    expect(fetchMock).toHaveBeenNthCalledWith(4, 'http://localhost:3001/api/v1/officers/2fa/disable', expect.objectContaining({ method: 'POST', body: JSON.stringify({ password: 'secretpassword', totpCode: '123456' }) }));
  });
});
