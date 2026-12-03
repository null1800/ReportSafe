import { and, eq, isNull, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  areaStationMappings,
  areas,
  administrativeDistricts,
  reportRoutingHistory,
  reports,
  stationJurisdictions,
  stations,
} from '../db/schema/index.js';

export interface RoutingResult {
  state: 'ROUTED' | 'PENDING_REVIEW';
  stationId: string | null;
  districtId: string | null;
  administrativeDistrictId: string | null;
  reason: string;
}

export async function routeReport(params: {
  reportId: string;
  areaCode: string;
  exactLocation?: { latitude: number; longitude: number };
}): Promise<RoutingResult> {
  if (params.exactLocation) {
    const { latitude, longitude } = params.exactLocation;
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new Error('Invalid incident coordinates');
    }
    const matches = await db.execute(sql`
      SELECT sj.station_id, sj.administrative_district_id
      FROM station_jurisdictions sj
      WHERE sj.is_active = true
        AND sj.boundary IS NOT NULL
        AND ST_Covers(sj.boundary, ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography)
      LIMIT 2
    `);
    const rows = (matches.rows ?? []) as Array<{ station_id: string; administrative_district_id: string | null }>;
    if (rows.length === 1) {
      const row = rows[0]!;
      const stationId = row.station_id;
      const stationRows = await db.select({ policeDistrictId: stations.policeDistrictId }).from(stations).where(eq(stations.id, stationId)).limit(1);
      const station = stationRows[0];
      return {
        state: 'ROUTED',
        stationId,
        districtId: station?.policeDistrictId ?? null,
        administrativeDistrictId: row.administrative_district_id ?? null,
        reason: 'Resolved from active PostGIS station jurisdiction',
      };
    }
    if (rows.length > 1) {
      return { state: 'PENDING_REVIEW', stationId: null, districtId: null, administrativeDistrictId: null, reason: 'Overlapping station jurisdictions require manual review' };
    }
  }

  const mappings = await db
    .select({ stationId: areaStationMappings.stationId })
    .from(areaStationMappings)
    .innerJoin(areas, eq(areaStationMappings.areaCode, areas.code))
    .where(and(eq(areaStationMappings.areaCode, params.areaCode), eq(areaStationMappings.isActive, true)));

  if (mappings.length === 1) {
    const mapping = mappings[0];
    if (!mapping) return { state: 'PENDING_REVIEW', stationId: null, districtId: null, administrativeDistrictId: null, reason: 'Ambiguous area mapping requires manual review' };
    const stationId = mapping.stationId;
    const stationRows = await db.select({
      policeDistrictId: stations.policeDistrictId,
      administrativeDistrictId: stations.administrativeDistrictId,
    }).from(stations).where(eq(stations.id, stationId)).limit(1);
    const station = stationRows[0];
    return {
      state: 'ROUTED',
      stationId,
      districtId: station?.policeDistrictId ?? null,
      administrativeDistrictId: station?.administrativeDistrictId ?? null,
      reason: 'Resolved from configured area-to-station mapping',
    };
  }
  if (mappings.length > 1) {
    return { state: 'PENDING_REVIEW', stationId: null, districtId: null, administrativeDistrictId: null, reason: 'Ambiguous area-to-station mapping requires manual review' };
  }
  return { state: 'PENDING_REVIEW', stationId: null, districtId: null, administrativeDistrictId: null, reason: 'No configured jurisdiction or area mapping matched the incident location' };
}
