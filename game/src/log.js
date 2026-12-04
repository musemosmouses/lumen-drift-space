// LUMEN DRIFT — log.js
// One job: the discovery log (the ship's log) and the objective tracker.
// Every survey, trade, flare warning and rescue lands here as one line,
// newest first, and the render layer reads only these helpers.

export const LOG_CAP = 30;

export function createLog() {
  return { entries: [], found: 0 };
}

// Add one line. kind picks the marker shown in front of the text:
// scan = survey, coin = trade, warn = danger, info = anything else.
export function logAdd(log, kind, text) {
  log.entries.unshift({ kind, text, sol: log.solNow || 0 });
  if (log.entries.length > LOG_CAP) log.entries.length = LOG_CAP;
  return log.entries[0];
}

// The lines the HUD shows, newest first, at most n of them.
export function logRecent(log, n) {
  return log.entries.slice(0, n);
}

// How many entries of a given kind the log holds.
export function logCountKind(log, kind) {
  let n = 0;
  for (const e of log.entries) if (e.kind === kind) n++;
  return n;
}

// Objective line: what the pilot still has to do, in one sentence.
export function objectiveText(surveyed, total, beaconFound) {
  if (beaconFound && surveyed >= total) return 'SURVEY COMPLETE — return to Haven Ring, pilot.';
  if (!beaconFound && surveyed >= total - 1) return 'One place left: find the ANCIENT BEACON.';
  return `Survey the belt: ${surveyed}/${total} systems charted.`;
}

// Short summary line for the victory screen.
export function logSummary(log) {
  const scans = logCountKind(log, 'scan');
  const trades = logCountKind(log, 'coin');
  return `${scans} surveys logged, ${trades} trades at Haven Ring.`;
}

// Clear the log (used when a run restarts mid-session).
export function logClear(log) {
  log.entries.length = 0;
  log.found = 0;
}
