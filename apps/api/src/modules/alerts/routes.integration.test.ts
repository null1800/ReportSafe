import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { buildApp } from '../../app.js';
import { db, pool } from '../../db/index.js';
import { alerts, areas, auditLogs, officers, stations } from '../../db/schema/index.js';
import { signOfficerJwt } from '../../lib/jwt.js';

const ids = {
  station1: '31000000-0000-4000-8000-000000000001', station2: '31000000-0000-4000-8000-000000000002',
  sup1: '32000000-0000-4000-8000-000000000001', sup2: '32000000-0000-4000-8000-000000000002',
  officer: '32000000-0000-4000-8000-000000000003', area1: 'INT-AREA-ONE', area2: 'INT-AREA-TWO',
};
const app = await buildApp();
let available = false;

async function token(sub: string, role: 'officer' | 'supervisor' | 'admin', stationId: string) {
  return signOfficerJwt({ sub, role, stationId, badgeNumber: 'INTEGRATION' });
}
async function auth(sub: string, role: 'officer' | 'supervisor' | 'admin', stationId: string) {
  return { authorization: `Bearer ${await token(sub, role, stationId)}` };
}

describe('officer alert rejection and audit logs (real PostgreSQL)', () => {
  beforeAll(async () => {
    try { await pool.query('SELECT 1'); available = true; } catch { available = false; }
    if (!available) return;
    await db.insert(stations).values([
      { id: ids.station1, name: 'Integration One', code: 'INT-ONE' },
      { id: ids.station2, name: 'Integration Two', code: 'INT-TWO' },
    ]).onConflictDoNothing();
    await db.insert(areas).values([
      { code: ids.area1, name: 'Integration Area One', stationId: ids.station1 },
      { code: ids.area2, name: 'Integration Area Two', stationId: ids.station2 },
    ]).onConflictDoNothing();
    await db.insert(officers).values([
      { id: ids.sup1, name: 'Supervisor One', badgeNumber: 'INT-S1', email: 'int-s1@example.test', passwordHash: 'x', role: 'supervisor', stationId: ids.station1 },
      { id: ids.sup2, name: 'Supervisor Two', badgeNumber: 'INT-S2', email: 'int-s2@example.test', passwordHash: 'x', role: 'supervisor', stationId: ids.station2 },
      { id: ids.officer, name: 'Officer One', badgeNumber: 'INT-O1', email: 'int-o1@example.test', passwordHash: 'x', role: 'officer', stationId: ids.station1 },
    ]).onConflictDoNothing();
    await app.ready();
  });

  afterAll(async () => {
    if (available) {
      await db.delete(auditLogs).where(eq(auditLogs.actorId, ids.sup1));
      await db.delete(auditLogs).where(eq(auditLogs.actorId, ids.sup2));
      await db.delete(auditLogs).where(eq(auditLogs.actorId, 'integration-system'));
      await db.delete(alerts).where(and(eq(alerts.targetArea, ids.area1), eq(alerts.createdBy, ids.officer)));
      await db.delete(alerts).where(eq(alerts.targetArea, ids.area2));
      await db.delete(officers).where(eq(officers.id, ids.sup1));
      await db.delete(officers).where(eq(officers.id, ids.sup2));
      await db.delete(officers).where(eq(officers.id, ids.officer));
      await db.delete(areas).where(eq(areas.code, ids.area1));
      await db.delete(areas).where(eq(areas.code, ids.area2));
      await db.delete(stations).where(eq(stations.id, ids.station1));
      await db.delete(stations).where(eq(stations.id, ids.station2));
    }
    await app.close();
    await pool.end();
  });

  it('rejects a draft and writes an audit row; denies officer and cross-station supervisor; conflicts for non-draft', async () => {
    expect(available, 'PostgreSQL integration database is unavailable').toBe(true);
    const [draft] = await db.insert(alerts).values({ title: 'Integration alert', message: 'Integration-only test alert message', targetArea: ids.area1, createdBy: ids.officer }).returning();
    const [published] = await db.insert(alerts).values({ title: 'Published alert', message: 'Already published test alert message', targetArea: ids.area1, createdBy: ids.officer, status: 'published' }).returning();
    const url = `/api/v1/officers/alerts/${draft!.id}/reject`;
    expect((await app.inject({ method: 'POST', url, headers: await auth(ids.sup1, 'supervisor', ids.station1) })).statusCode).toBe(200);
    const [rejected] = await db.select().from(alerts).where(eq(alerts.id, draft!.id));
    expect(rejected?.status).toBe('rejected');
    const audit = await db.select().from(auditLogs).where(and(eq(auditLogs.resourceId, draft!.id), eq(auditLogs.action, 'alert_reject')));
    expect(audit).toHaveLength(1);
    expect((await app.inject({ method: 'POST', url: `/api/v1/officers/alerts/${published!.id}/reject`, headers: await auth(ids.sup1, 'supervisor', ids.station1) })).statusCode).toBe(409);
    expect((await app.inject({ method: 'POST', url: `/api/v1/officers/alerts/${published!.id}/reject`, headers: await auth(ids.officer, 'officer', ids.station1) })).statusCode).toBe(403);
    const otherStationDraft = await db.insert(alerts).values({ title: 'Other station', message: 'Other station integration alert message', targetArea: ids.area2, createdBy: ids.officer }).returning();
    expect((await app.inject({ method: 'POST', url: `/api/v1/officers/alerts/${otherStationDraft[0]!.id}/reject`, headers: await auth(ids.sup1, 'supervisor', ids.station1) })).statusCode).toBe(403);
  });

  it('limits audit log results to station resources and paginates', async () => {
    expect(available, 'PostgreSQL integration database is unavailable').toBe(true);
    const [one] = await db.insert(alerts).values({ title: 'Audit one', message: 'Audit test alert message one', targetArea: ids.area1, createdBy: ids.officer, status: 'rejected' }).returning();
    const [two] = await db.insert(alerts).values({ title: 'Audit two', message: 'Audit test alert message two', targetArea: ids.area1, createdBy: ids.officer, status: 'rejected' }).returning();
    const [foreign] = await db.insert(alerts).values({ title: 'Audit foreign', message: 'Audit test alert message foreign', targetArea: ids.area2, createdBy: ids.officer, status: 'rejected' }).returning();
    await db.insert(auditLogs).values([
      { actorId: 'integration-system', actorType: 'system', action: 'alert_reject', resourceType: 'alert', resourceId: one!.id, outcome: 'SUCCESS', metadata: { latitude: 12.3, recoverySecret: 'hidden' } },
      { actorId: 'integration-system', actorType: 'system', action: 'alert_reject', resourceType: 'alert', resourceId: two!.id, outcome: 'SUCCESS' },
      { actorId: ids.sup2, actorType: 'officer', action: 'alert_reject', resourceType: 'alert', resourceId: foreign!.id, outcome: 'SUCCESS' },
      { actorId: 'integration-system', actorType: 'system', action: 'alert_reject', resourceType: 'alert', resourceId: 'ALT-101', outcome: 'SUCCESS' },
      { actorId: 'integration-system', actorType: 'system', action: 'report_view', resourceType: 'report', resourceId: 'RS-7K4M-92QX', outcome: 'SUCCESS' },
    ]);
    const url = '/api/v1/officers/audit-logs?limit=1&offset=0&action=alert_reject';
    const response = await app.inject({ method: 'GET', url, headers: await auth(ids.sup1, 'supervisor', ids.station1) });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.total).toBeGreaterThanOrEqual(2);
    expect(body.logs).toHaveLength(1);
    expect(body.logs[0].resourceId).not.toBe(foreign!.id);
    expect(body.logs[0].metadata).not.toHaveProperty('latitude');
    expect(body.logs[0].metadata).not.toHaveProperty('recoverySecret');
    const secondPage = await app.inject({ method: 'GET', url: '/api/v1/officers/audit-logs?limit=1&offset=1&action=alert_reject', headers: await auth(ids.sup1, 'supervisor', ids.station1) });
    expect(secondPage.json().logs[0].id).not.toBe(body.logs[0].id);
    expect((await app.inject({ method: 'GET', url: '/api/v1/officers/audit-logs', headers: await auth(ids.officer, 'officer', ids.station1) })).statusCode).toBe(403);

    const adminResponse = await app.inject({ method: 'GET', url: '/api/v1/officers/audit-logs', headers: await auth(ids.sup1, 'admin', ids.station1) });
    expect(adminResponse.statusCode).toBe(200);
  });
});
