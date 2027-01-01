/**
 * Authentic Bilingual English/Filipino LRT-2 PA Announcement Controller.
 * Drives cabin chime + HUD subtitle banner with exact departure, approaching,
 * terminus, interchange, and Santolan island-platform door-side scripts.
 */
export function makePa(onBanner) {
  let announcedNext = -1;
  let announcedNear = -1;
  let announcedHere = -1;

  function say(text, audio) {
    audio?.chime();
    onBanner?.(text);
  }

  function reset() {
    announcedNext = -1;
    announcedNear = -1;
    announcedHere = -1;
  }

  function update({ trip, stations, distToStop, kmh, stopped, audio }) {
    const st = stations[trip.next];
    if (!st) return;

    // Departure: "Next station is..."
    if (!stopped && kmh > 10 && distToStop > 420 && announcedNext !== trip.next) {
      announcedNext = trip.next;
      let msg = `Next station is ${st.name}. Ang susunod na istasyon ay ${st.name}.`;
      if (st.interchange) msg += ` (${st.interchange})`;
      say(msg, audio);
    }

    // Approaching: "Arriving at..."
    if (!stopped && distToStop < 320 && distToStop > 50 && announcedNear !== trip.next) {
      announcedNear = trip.next;
      const side = st.platformType === 'island' ? 'LEFT (Island Platform)' : 'RIGHT';
      let msg = `Arriving at ${st.name}. Paparating na sa ${st.name}. Doors open on the ${side}.`;
      if (st.level === 'underground') msg = `Arriving at ${st.name} Underground Station. Paparating na sa ${st.name}. Doors open on the ${side}.`;
      say(msg, audio);
    }

    // Stopped at station
    if (stopped && announcedHere !== trip.current) {
      announcedHere = trip.current;
      const cur = stations[trip.current];
      if (cur?.terminus && trip.stopsDone > 0) {
        say(`This is ${cur.name} Terminal Station. Please take all your belongings with you. Salamat sa pagsakay sa LRT-2!`, audio);
      }
    }
  }

  return { update, reset, say };
}
