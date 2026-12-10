// A single origin/profile owns this marker. It is not a shared production start date.
export const activationKey = 'meta:nozzle-v1-activation';
export function validActivation(value) {
  if (!value || typeof value.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.date)
    || !Number.isInteger(value.minute) || value.minute < 0 || value.minute >= 1440) return false;
  const parsed = new Date(value.date + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value.date;
}
export function chooseActivation(saved, now, existingRecords = []) {
  if (saved !== undefined) {
    if (!validActivation(saved)) throw new Error('Invalid cleaning activation marker');
    return { date: saved.date, minute: saved.minute };
  }
  if (!validActivation(now)) throw new Error('Invalid activation clock');
  if (existingRecords.some(e => e?.task?.startsWith('nozzle-v1-') || e?.targets?.some(id => id.startsWith('nozzle-v1-')))) {
    throw new Error('Cleaning activation marker missing with confirmed cleaning history');
  }
  return { date: now.date, minute: now.minute };
}
export function beforeCleaningActivation(date, task, activation) {
  return Boolean(activation && task.series === 'nozzle' &&
    (date < activation.date || (date === activation.date && task.minute < activation.minute)));
}

export const evidenceKey = 'meta:nozzle-v2-evidence';

// Neither metadata value has a top-level date indexed as a check event.
export function resolvePair(marker, evidence, now) {
  if (marker === undefined && evidence?.version === 2 && evidence.state === 'new') {
    return { point: chooseActivation(undefined, now), write: true };
  }
  if (marker && !Object.hasOwn(marker, 'version') && evidence === undefined &&
      Object.keys(marker).sort().join(',') === 'date,minute') {
    return { point: chooseActivation(marker, now), write: true };
  }
  if (marker?.version === 2 && evidence?.version === 2 && evidence.state === 'active' &&
      !Object.hasOwn(marker, 'date') && !Object.hasOwn(evidence, 'date') &&
      validActivation(marker.point) && validActivation(evidence.point) &&
      marker.point.date === evidence.point.date && marker.point.minute === evidence.point.minute) {
    return { point: chooseActivation(marker.point, now), write: false };
  }
  throw new Error('Cleaning activation evidence missing or inconsistent');
}

function samePoint(a, b) {
  return a.date === b.date && a.minute === b.minute;
}

function validAudit(entry) {
  if (entry?.version !== 1 || !validActivation(entry.point) ||
      !validActivation(entry.observed)) return false;
  switch (entry.action) {
    // Explicit activation adopts the minute the user was shown.
    case 'activate': return samePoint(entry.point, entry.observed);
    // Initial migration and recovery may preserve an earlier or later point.
    case 'ready':
    case 'restore': return true;
    default: return false;
  }
}

// Only the latest committed audit entry is eligible as a recovery source.
export function recoveryPlan(marker, evidence, audit, now) {
  const logged = validAudit(audit) ? audit.point : null;
  try {
    const pair = resolvePair(marker, evidence, now);
    if (audit === undefined || (logged && samePoint(logged, pair.point) && evidence?.state !== 'new')) {
      return { kind: 'ready', ...pair };
    }
  } catch { /* Evaluate surviving records before offering a recovery. */ }

  const legacy = marker && Object.keys(marker).sort().join(',') === 'date,minute';
  const fromMarker = legacy ? marker : marker?.version === 2 ? marker.point : null;
  const fromEvidence = evidence?.version === 2 && evidence.state === 'active' ? evidence.point : null;
  const known = [fromMarker, fromEvidence, logged].find(validActivation);
  // A readable but malformed record can contradict a date, never authenticate it.
  const readable = [legacy ? marker : marker?.point, evidence?.point, audit?.point].filter(validActivation);
  const conflict = readable.some(point => !samePoint(point, readable[0]));
  if (known && !conflict) return { kind: 'restore', point: { date: known.date, minute: known.minute } };
  return { kind: 'activate', conflict, point: validActivation(now) ? { date: now.date, minute: now.minute } : null };
}
