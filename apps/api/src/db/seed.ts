import argon2 from 'argon2';
import { and, eq } from 'drizzle-orm';
import { db, pool } from './index.js';
import {
  stations,
  areas,
  officers,
  reports,
  reportLocationsExact,
  reportCredentials,
  reportMessages,
  alerts,
  auditLogs,
  administrativeDistricts,
  permissions,
  rolePermissions,
  officerAssignments,
  policeDistricts,
  areaStationMappings,
} from './schema/index.js';
import { hashRecoverySecret } from '../lib/crypto.js';
import { logger } from '../lib/logger.js';

export async function seed() {
  logger.info('🌱 Seeding database with production-ready Lusaka baseline data...');

  try {
    const districtSeeds: Array<[string, string]> = [
      ['Lusaka', 'LUSAKA'], ['Chongwe', 'CHONGWE'], ['Kafue', 'KAFUE'],
      ['Chilanga', 'CHILANGA'], ['Luangwa', 'LUANGWA'], ['Rufunsa', 'RUFUNSA'],
    ];
    const lusakaDistrict = await db.insert(administrativeDistricts).values(
      districtSeeds.map(([name, code]) => ({ name, code, province: 'Lusaka' }))
    ).onConflictDoNothing().returning();

    const permissionNames: Array<[string, string]> = [
      ['reports.view', 'View reports within scope'], ['reports.view_assigned', 'View assigned reports'],
      ['reports.view_station', 'View station reports'], ['reports.view_district', 'View district reports'],
      ['reports.view_province', 'View province reports'], ['reports.view_exact_location', 'View exact incident coordinates'],
      ['reports.view_evidence', 'View evidence'], ['reports.assign', 'Assign reports'],
      ['reports.reassign', 'Reassign reports'], ['reports.escalate', 'Escalate reports'],
      ['reports.update_status', 'Update report status'], ['reports.send_message', 'Send citizen-facing messages'],
      ['reports.close', 'Close reports'], ['officers.manage', 'Manage officers'], ['officers.assign', 'Assign officers'],
      ['stations.manage', 'Manage stations'], ['districts.manage', 'Manage districts'], ['alerts.create', 'Create alerts'],
      ['alerts.approve', 'Approve alerts'], ['audit.view', 'View audit records'], ['audit.export', 'Export audit records'],
      ['system.configure', 'Configure system'],
    ];
    await db.insert(permissions).values(permissionNames.map(([name, description]) => ({ name, description }))).onConflictDoNothing();

    const allPermissions = await db.select().from(permissions);
    const roleMap: Record<string, string[]> = {
      SYSTEM_ADMIN: ['officers.manage', 'officers.assign', 'stations.manage', 'districts.manage', 'system.configure', 'audit.view'],
      PROVINCIAL_COMMANDER: ['reports.view', 'reports.view_province', 'reports.view_exact_location', 'reports.view_evidence', 'reports.escalate', 'reports.reassign', 'audit.view', 'alerts.create', 'alerts.approve'],
      DISTRICT_COMMANDER: ['reports.view', 'reports.view_district', 'reports.escalate', 'reports.reassign', 'audit.view'],
      STATION_SUPERVISOR: ['reports.view', 'reports.view_station', 'reports.assign', 'reports.reassign', 'reports.escalate', 'reports.update_status', 'reports.send_message'],
      INVESTIGATING_OFFICER: ['reports.view_assigned', 'reports.update_status', 'reports.send_message', 'reports.escalate'],
      AUDITOR: ['audit.view', 'audit.export'],
    };
    for (const [role, names] of Object.entries(roleMap)) {
      for (const name of names) {
        const permission = allPermissions.find((item) => item.name === name);
        if (permission) {
          await db.insert(rolePermissions).values({ role, permissionId: permission.id }).onConflictDoNothing();
        }
      }
    }

    // 1. Police Stations
    const [stationDemo, stationWoodlands, stationMatero] = await db
      .insert(stations)
      .values([
        {
          name: 'Demo Station',
          code: 'DEMO-STN',
        },
        {
          name: 'Woodlands Police Station',
          code: 'LUS-WDL',
        },
        {
          name: 'Matero Police Station',
          code: 'LUS-MAT',
        },
      ])
      .onConflictDoNothing()
      .returning();

    // Fetch stations if already present
    const allStations = await db.select().from(stations);
    const demoStation = allStations.find((s) => s.code === 'DEMO-STN') ?? stationDemo;
    const woodlandsStation = allStations.find((s) => s.code === 'LUS-WDL') ?? stationWoodlands;
    const materoStation = allStations.find((s) => s.code === 'LUS-MAT') ?? stationMatero;

    if (!demoStation || !woodlandsStation) {
      throw new Error('Could not initialize police stations.');
    }

    const [lusakaAdminDistrict] = await db.select().from(administrativeDistricts).where(eq(administrativeDistricts.code, 'LUSAKA')).limit(1);
    await db.update(stations).set({ administrativeDistrictId: lusakaAdminDistrict?.id ?? null, simulated: true, active: true }).where(eq(stations.code, 'DEMO-STN'));
    await db.update(stations).set({ administrativeDistrictId: lusakaAdminDistrict?.id ?? null, simulated: true, active: true }).where(eq(stations.code, 'LUS-WDL'));
    await db.update(stations).set({ administrativeDistrictId: lusakaAdminDistrict?.id ?? null, simulated: true, active: true }).where(eq(stations.code, 'LUS-MAT'));

    // 2. Lusaka Areas
    await db
      .insert(areas)
      .values([
        {
          code: 'MATERO',
          name: 'Matero Suburb',
          stationId: demoStation.id,
          centroidLat: -15.3852,
          centroidLng: 28.2711,
        },
        {
          code: 'KALINGALINGA',
          name: 'Kalingalinga Compound',
          stationId: demoStation.id,
          centroidLat: -15.4124,
          centroidLng: 28.3341,
        },
        {
          code: 'WOODLANDS',
          name: 'Woodlands Suburb',
          stationId: woodlandsStation.id,
          centroidLat: -15.4389,
          centroidLng: 28.3475,
        },
        {
          code: 'CHAWAMA',
          name: 'Chawama Compound',
          stationId: demoStation.id,
          centroidLat: -15.4510,
          centroidLng: 28.2812,
        },
        {
          code: 'CHELSTONE',
          name: 'Chelstone Area',
          stationId: demoStation.id,
          centroidLat: -15.3689,
          centroidLng: 28.3982,
        },
        {
          code: 'KABWATA',
          name: 'Kabwata Suburb',
          stationId: demoStation.id,
          centroidLat: -15.4389,
          centroidLng: 28.3050,
        },
        {
          code: 'EMMASDALE',
          name: 'Emmasdale Area',
          stationId: demoStation.id,
          centroidLat: -15.3950,
          centroidLng: 28.2800,
        },
        {
          code: 'MUNALI',
          name: 'Munali Suburb',
          stationId: demoStation.id,
          centroidLat: -15.3890,
          centroidLng: 28.3350,
        },
        {
          code: 'RHODES_PARK',
          name: 'Rhodes Park',
          stationId: demoStation.id,
          centroidLat: -15.4150,
          centroidLng: 28.3000,
        },
      ])
      .onConflictDoNothing();

    await db.insert(areaStationMappings).values([
      { areaCode: 'MATERO', stationId: demoStation.id, isActive: true, simulated: true },
      { areaCode: 'KALINGALINGA', stationId: demoStation.id, isActive: true, simulated: true },
      { areaCode: 'WOODLANDS', stationId: woodlandsStation.id, isActive: true, simulated: true },
      { areaCode: 'CHAWAMA', stationId: demoStation.id, isActive: true, simulated: true },
      { areaCode: 'CHELSTONE', stationId: demoStation.id, isActive: true, simulated: true },
      { areaCode: 'KABWATA', stationId: demoStation.id, isActive: true, simulated: true },
      { areaCode: 'EMMASDALE', stationId: demoStation.id, isActive: true, simulated: true },
      { areaCode: 'MUNALI', stationId: demoStation.id, isActive: true, simulated: true },
      { areaCode: 'RHODES_PARK', stationId: demoStation.id, isActive: true, simulated: true },
    ]).onConflictDoNothing();

    // 3. Officers (Argon2id password hashing)
    const passwordHash = await argon2.hash('DemoPassword2026!', {
      type: argon2.argon2id,
    });

    const [officerA, supervisorB, officerC] = await db
      .insert(officers)
      .values([
        {
          name: 'Officer A',
          badgeNumber: 'ZP-01001',
          email: 'officer.a@demostation.zm',
          passwordHash,
          role: 'INVESTIGATING_OFFICER',
          stationId: demoStation.id,
          active: true,
        },
        {
          name: 'Supervisor B',
          badgeNumber: 'ZP-00502',
          email: 'supervisor.b@demostation.zm',
          passwordHash,
          role: 'STATION_SUPERVISOR',
          stationId: demoStation.id,
          active: true,
        },
        {
          name: 'Officer C',
          badgeNumber: 'ZP-01440',
          email: 'officer.c@woodlands.zm',
          passwordHash,
          role: 'INVESTIGATING_OFFICER',
          stationId: woodlandsStation.id,
          active: true,
        },
      ])
      .onConflictDoNothing()
      .returning();

    const allOfficers = await db.select().from(officers);
    const resolvedOfficerA = allOfficers.find((o) => o.email === 'officer.a@demostation.zm') ?? officerA;
    const resolvedSupervisorB = allOfficers.find((o) => o.email === 'supervisor.b@demostation.zm') ?? supervisorB;

    await db.insert(officers).values([
      {
        name: 'Simulated System Administrator',
        badgeNumber: 'SIM-ADM-001',
        email: 'admin@reportsafe.sim',
        passwordHash,
        role: 'SYSTEM_ADMIN',
        stationId: demoStation.id,
        active: true,
      },
      {
        name: 'Simulated Provincial Commander',
        badgeNumber: 'SIM-PC-001',
        email: 'provincial@reportsafe.sim',
        passwordHash,
        role: 'PROVINCIAL_COMMANDER',
        stationId: demoStation.id,
        active: true,
      },
      {
        name: 'Simulated District Commander',
        badgeNumber: 'SIM-DC-001',
        email: 'district@reportsafe.sim',
        passwordHash,
        role: 'DISTRICT_COMMANDER',
        stationId: demoStation.id,
        active: true,
      },
      {
        name: 'Simulated Auditor',
        badgeNumber: 'SIM-AUD-001',
        email: 'auditor@reportsafe.sim',
        passwordHash,
        role: 'AUDITOR',
        stationId: demoStation.id,
        active: true,
      },
    ]).onConflictDoNothing();

    const [simulatedPoliceDistrict] = await db.insert(policeDistricts).values({
      name: 'SIMULATED Lusaka Central Police District',
      code: 'SIM-LUS-CENTRAL',
      administrativeDistrictId: lusakaAdminDistrict?.id ?? null,
      active: true,
      simulated: true,
    }).onConflictDoNothing().returning();
    const [resolvedPoliceDistrict] = await db.select().from(policeDistricts).where(eq(policeDistricts.code, 'SIM-LUS-CENTRAL')).limit(1);
    if (resolvedPoliceDistrict) {
      await db.update(stations).set({ policeDistrictId: resolvedPoliceDistrict.id }).where(eq(stations.code, 'DEMO-STN'));
      await db.update(stations).set({ policeDistrictId: resolvedPoliceDistrict.id }).where(eq(stations.code, 'LUS-WDL'));
      await db.update(stations).set({ policeDistrictId: resolvedPoliceDistrict.id }).where(eq(stations.code, 'LUS-MAT'));

      const seededRoleAssignments = [
        ['admin@reportsafe.sim', 'SYSTEM_ADMIN', null],
        ['provincial@reportsafe.sim', 'PROVINCIAL_COMMANDER', null],
        ['district@reportsafe.sim', 'DISTRICT_COMMANDER', resolvedPoliceDistrict.id],
        ['auditor@reportsafe.sim', 'AUDITOR', resolvedPoliceDistrict.id],
      ] as const;
      for (const [email, role, policeDistrictId] of seededRoleAssignments) {
        const [roleOfficer] = await db.select().from(officers).where(eq(officers.email, email)).limit(1);
        if (roleOfficer) {
          const existing = await db.select({ id: officerAssignments.id })
            .from(officerAssignments)
            .where(and(eq(officerAssignments.officerId, roleOfficer.id), eq(officerAssignments.role, role)))
            .limit(1);
          if (!existing[0]) {
            await db.insert(officerAssignments).values({
              officerId: roleOfficer.id,
              role,
              policeDistrictId,
              administrativeDistrictId: lusakaAdminDistrict?.id ?? null,
              active: true,
            });
          }
        }
      }

      if (resolvedOfficerA) {
        const existing = await db.select({ id: officerAssignments.id }).from(officerAssignments).where(and(eq(officerAssignments.officerId, resolvedOfficerA.id), eq(officerAssignments.stationId, demoStation.id))).limit(1);
        if (!existing[0]) {
          await db.insert(officerAssignments).values({
            officerId: resolvedOfficerA.id,
            role: 'INVESTIGATING_OFFICER',
            stationId: demoStation.id,
            policeDistrictId: resolvedPoliceDistrict.id,
            administrativeDistrictId: lusakaAdminDistrict?.id ?? null,
            active: true,
          });
        }
      }
      if (resolvedSupervisorB) {
        const existing = await db.select({ id: officerAssignments.id }).from(officerAssignments).where(and(eq(officerAssignments.officerId, resolvedSupervisorB.id), eq(officerAssignments.stationId, demoStation.id))).limit(1);
        if (!existing[0]) {
          await db.insert(officerAssignments).values({
            officerId: resolvedSupervisorB.id,
            role: 'STATION_SUPERVISOR',
            stationId: demoStation.id,
            policeDistrictId: resolvedPoliceDistrict.id,
            administrativeDistrictId: lusakaAdminDistrict?.id ?? null,
            active: true,
          });
        }
      }
    }

    // 4. Baseline Real Reports (Aligned with Demo Journeys 1 & 2)
    const [report1] = await db
      .insert(reports)
      .values([
        {
          publicReference: 'RS-7K4M-92QX',
          category: 'theft',
          description: 'Stolen bicycle outside Matero Market main entrance near the taxi rank.',
          status: 'new',
          areaCode: 'MATERO',
          stationId: demoStation.id,
        },
      ])
      .onConflictDoNothing()
      .returning();

    if (report1) {
      // Credentials HMAC-SHA256 for secret '7K4M-92QX-FNJR-8P3K'
      await db.insert(reportCredentials).values({
        reportId: report1.id,
        credentialHash: hashRecoverySecret('7K4M-92QX-FNJR-8P3K'),
      });

      // Exact Location (Supervisor-only access)
      await db.insert(reportLocationsExact).values({
        reportId: report1.id,
        latitude: -15.3852,
        longitude: 28.2711,
        accuracyMeters: 5.0,
      });

      // Initial officer reply message
      if (resolvedOfficerA) {
        await db.insert(reportMessages).values({
          reportId: report1.id,
          senderType: 'officer',
          officerId: resolvedOfficerA.id,
          body: 'Thank you for your report. Could you provide additional details on the exact direction the suspects fled or any vehicle details?',
        });
      }
    }

    // Report 2: In-review case in Kalingalinga
    const [report2] = await db
      .insert(reports)
      .values([
        {
          publicReference: 'RS-3F8L-19BA',
          category: 'vandalism',
          description: 'Broken security gate and damaged street lighting fixtures along main market road.',
          status: 'in_progress',
          areaCode: 'KALINGALINGA',
          stationId: demoStation.id,
        },
      ])
      .onConflictDoNothing()
      .returning();

    if (report2) {
      await db.insert(reportCredentials).values({
        reportId: report2.id,
        credentialHash: hashRecoverySecret('3F8L-19BA-K4NP-22XW'),
      });

      await db.insert(reportLocationsExact).values({
        reportId: report2.id,
        latitude: -15.4124,
        longitude: 28.3341,
        accuracyMeters: 10.0,
      });
    }

    // 5. Dual-Control Public Alerts (Journey 4)
    if (resolvedOfficerA && resolvedSupervisorB) {
      await db
        .insert(alerts)
        .values([
          {
            title: 'Increased Night Patrols near Main Market',
            message: 'Demo Station officers have stepped up foot patrols around Matero Market following recent theft reports.',
            targetArea: 'MATERO',
            status: 'published',
            createdBy: resolvedOfficerA.id,
            approvedBy: resolvedSupervisorB.id, // Satisfies dual-control constraint createdBy <> approvedBy
          },
          {
            title: 'Community Safety: Vehicle Theft Advisory',
            message: 'Heightened surveillance in Matero commercial zones after midnight. Drivers advised to park in secured premises.',
            targetArea: 'MATERO',
            status: 'draft',
            createdBy: resolvedOfficerA.id,
          },
        ])
        .onConflictDoNothing();
    }

    // 6. Append-Only Audit Logs (Section 4 compliance)
    await db
      .insert(auditLogs)
      .values([
        {
          actorId: resolvedOfficerA?.id ?? 'officer-a',
          actorType: 'officer',
          action: 'report_status_change',
          resourceType: 'report',
          resourceId: 'RS-7K4M-92QX',
          outcome: 'SUCCESS',
          metadata: {
            oldStatus: 'new',
            newStatus: 'in_progress',
            reason: 'Assigned to Demo Station patrol team for inspection.',
          },
        },
        {
          actorId: resolvedSupervisorB?.id ?? 'supervisor-b',
          actorType: 'officer',
          action: 'alert_approve',
          resourceType: 'alert',
          resourceId: 'ALT-101',
          outcome: 'SUCCESS',
          metadata: {
            title: 'Increased Night Patrols near Main Market',
            dualControlVerified: true,
          },
        },
      ])
      .onConflictDoNothing();

    logger.info('✅ Real baseline production seed completed successfully.');
  } catch (error) {
    logger.error(error, '❌ Error seeding database');
    throw error;
  }
}

if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  seed()
    .then(() => pool.end())
    .catch(() => process.exit(1));
}
