import argon2 from 'argon2';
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
} from './schema/index.js';
import { hashRecoverySecret } from '../lib/crypto.js';
import { logger } from '../lib/logger.js';

export async function seed() {
  logger.info('🌱 Seeding database with production-ready Lusaka baseline data...');

  try {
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
          role: 'officer',
          stationId: demoStation.id,
          active: true,
        },
        {
          name: 'Supervisor B',
          badgeNumber: 'ZP-00502',
          email: 'supervisor.b@demostation.zm',
          passwordHash,
          role: 'supervisor',
          stationId: demoStation.id,
          active: true,
        },
        {
          name: 'Officer C',
          badgeNumber: 'ZP-01440',
          email: 'officer.c@woodlands.zm',
          passwordHash,
          role: 'officer',
          stationId: woodlandsStation.id,
          active: true,
        },
      ])
      .onConflictDoNothing()
      .returning();

    const allOfficers = await db.select().from(officers);
    const resolvedOfficerA = allOfficers.find((o) => o.email === 'officer.a@demostation.zm') ?? officerA;
    const resolvedSupervisorB = allOfficers.find((o) => o.email === 'supervisor.b@demostation.zm') ?? supervisorB;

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
