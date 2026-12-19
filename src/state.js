import { mulberry32, clamp } from './util.js';

export const REPORT = { NORMAL: 0, ANOMALY: 1, LOCKDOWN: 2 };

/** Real seconds per in-game hour. */
export const HOUR_LEN = 100;
/** Report window opens at HH:24. */
export const REPORT_OPEN = 40;
/** Center reminds the player at HH:45. */
export const WARN_AT = 75;
/** 00:00 → 06:00 */
export const HOURS = 6;

/** Control states the manual requires when nothing is wrong. Door lock is free. */
const STANDARD = { curtainClosed: false, radarOn: true, ventOpen: true };

/**
 * severity: report level required
 * persistent: unhandled anomalies escalate into the next hour
 * needs: control states required to resolve it
 * ending: ending reached if it escalates to stage 3
 */
export const ANOMALIES = {
  reverse_rain: { severity: REPORT.ANOMALY, persistent: true, ending: 'updraft', needs: { curtainClosed: true } },
  phantom_storm: { severity: REPORT.ANOMALY, persistent: true, ending: 'echo', needs: { radarOn: false } },
  sentient_fog: { severity: REPORT.LOCKDOWN, persistent: true, ending: 'outside', needs: { ventOpen: false, doorLocked: true } },
  // Instrument fault, not an anomaly: the correct call is a normal report.
  faulty_thermo: { severity: REPORT.NORMAL, persistent: false, needs: {} },
};

function shuffle(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createState(seed = (Math.random() * 2 ** 32) >>> 0) {
  const rand = mulberry32(seed);
  const pool = shuffle(['reverse_rain', 'phantom_storm', 'sentient_fog', 'faulty_thermo', null], rand);
  return {
    seed,
    rand,
    phase: 'title', // title | card | playing | resolving | ending
    hour: 0,
    hourTime: 0,
    time: 0,
    view: 0, // 0 window, 1 instruments, 2 entrance, 3 radar
    integrity: 3,
    controls: { curtainClosed: false, radarOn: true, ventOpen: true, doorLocked: false },
    active: [],
    schedule: [null, ...pool], // first hour is always quiet
    weather: { temp: 12.4, backup: 12.4, pressure: 1013, wind: 8, humid: 91, rain: 2.4 },
    fx: { curtain: 0, radarWarm: 1, flash: 0, doorShake: 0, glitch: 0 },
    flags: {},
    timers: { thunder: 16, knock: 6 },
    history: [],
  };
}

/** Active anomaly that has already manifested this hour. */
export function getAnomaly(s, id) {
  return s.active.find((a) => a.id === id && a.appeared) || null;
}

/** 0..1 escalation: stage 1 covers 0–0.45, stage 2 covers 0.5–0.95. */
export function intensity(a) {
  if (!a) return 0;
  return clamp((a.stage - 1 + Math.min(1, a.age / 60) * 0.9) / 2, 0, 1);
}

export function beginHour(s) {
  s.hourTime = 0;
  s.flags = {};
  const id = s.schedule[s.hour];
  if (id && !s.active.some((a) => a.id === id)) {
    s.active.push({ id, stage: 1, appearAt: 6 + s.rand() * 24, appeared: false, age: 0 });
  }
}

export function requiredFor(s) {
  let report = REPORT.NORMAL;
  const need = { ...STANDARD };
  for (const a of s.active) {
    const def = ANOMALIES[a.id];
    report = Math.max(report, def.severity);
    Object.assign(need, def.needs);
  }
  return { report, need };
}

export function evaluate(s, report) {
  const { report: required, need } = requiredFor(s);
  const actionsOk = Object.entries(need).every(([k, v]) => s.controls[k] === v);
  const reportOk = report === required;
  const ok = reportOk && actionsOk;
  s.history.push({ hour: s.hour, report, required, ok });
  if (ok) {
    s.active = [];
  } else {
    s.integrity -= 1;
    s.active = s.active
      .filter((a) => ANOMALIES[a.id].persistent)
      .map((a) => ({ ...a, stage: a.stage + 1, appearAt: 0, appeared: false, age: 0 }));
  }
  return { ok, reportOk, actionsOk, missed: report === null };
}

export function endingFor(s) {
  const lethal = s.active.find((a) => a.stage >= 3);
  if (lethal) return ANOMALIES[lethal.id].ending;
  if (s.integrity <= 0) return 'static';
  if (s.hour >= HOURS - 1) return 'dawn';
  return null;
}
