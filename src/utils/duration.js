const SECOND_UNITS = ['sec', 'seconds'];

/**
 * Duration of a timer/step/exercise in seconds.
 * 'sec' and 'seconds' are seconds; any other unit ('min', 'minutes') is minutes.
 * `defaultUnit` applies when the item has no unit.
 */
export function getStepDurationSec(step, defaultUnit = 'min') {
  if (!step) return 0;
  const duration = Number(step.duration) || 0;
  const unit = step.unit || defaultUnit;
  return SECOND_UNITS.includes(unit) ? duration : duration * 60;
}

export function getTotalDurationSec(steps, defaultUnit = 'min') {
  if (!Array.isArray(steps)) return 0;
  return steps.reduce((total, step) => total + getStepDurationSec(step, defaultUnit), 0);
}
