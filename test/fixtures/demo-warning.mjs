// Legacy fixture for checking individual and grouped history.
export function demoWarning(state) {
  return state.get('route-2') ? null : { target: 'route-2', group: 'round' };
}
