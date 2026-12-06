// Fixed demo trigger. Real timing and escalation belong to a future rules engine.
export function demoWarning(state) {
  return state.get('route-2') ? null : { target: 'route-2', group: 'round' };
}
