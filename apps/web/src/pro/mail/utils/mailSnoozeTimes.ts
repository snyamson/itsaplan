const HOURS_LATER = 3;
const MORNING = 8;

// Local times for the three quick choices: in three hours, tomorrow at eight, and the
// coming Monday at eight (a week on when today is Monday).
export function snoozeTimes(now: Date) {
  const day = (now.getDay() + 6) % 7; // Monday is 0
  return {
    later: new Date(now.getTime() + HOURS_LATER * 3_600_000),
    tomorrow: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, MORNING),
    week: new Date(now.getFullYear(), now.getMonth(), now.getDate() + (7 - day), MORNING),
  };
}
