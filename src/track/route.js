export const ROUTES = {
  fullEast: { label: 'Full Line: Recto → Antipolo', from: 0, to: 12, lane: 0 },
  fullWest: { label: 'Full Line: Antipolo → Recto', from: 12, to: 0, lane: 1 },
  tunnelRun: { label: 'Tunnel Run: Cubao → Katipunan → Santolan', from: 7, to: 10, lane: 0 },
  eastExt: { label: '2021 East Ext: Santolan → Antipolo', from: 10, to: 12, lane: 0 },
  westUbelt: { label: 'University Belt: Cubao → Recto', from: 7, to: 0, lane: 1 },
  free: { label: 'Free Will: Drive Anywhere', from: 0, to: 12, lane: 0, free: true },
};

export function makeRouteManager(track) {
  function platformSide(stationIdx, dir) {
    const st = track.stations[stationIdx];
    if (!st) return 'R';
    // At Santolan (PL11), the central island platform sits BETWEEN both tracks!
    // Going East (dir > 0, lane 0 = south/right side of centerline): island is on LEFT.
    // Going West (dir < 0, lane 1 = north/left side of centerline): island is on LEFT.
    if (st.platformType === 'island') return 'L';
    // All other 12 stations have outer side platforms -> doors open on the RIGHT of travel direction.
    return 'R';
  }

  function makeTrip(fromIdx, toIdx, { free = false } = {}) {
    const dir = toIdx >= fromIdx ? 1 : -1;
    const lane = dir > 0 ? 0 : 1;
    const nextIdx = free ? Math.min(track.stations.length - 1, Math.max(0, fromIdx + dir)) : fromIdx + dir;
    return {
      from: fromIdx,
      to: toIdx,
      dir,
      lane,
      free,
      current: fromIdx,
      next: Math.max(0, Math.min(track.stations.length - 1, nextIdx)),
      stopped: true,
      doorsOpened: false,
      dwell: 30,
      finished: false,
      score: 100,
      stopsDone: 0,
      stopErrors: [],
      overspeeds: 0,
      ebCount: 0,
    };
  }

  return { ROUTES, platformSide, makeTrip };
}
