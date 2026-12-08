import {
  setScheduleIssueFilter,
  setScheduleOptionsCheck,
  setScheduleTypes,
} from '#modules/agents/schedules/extension';
import { onProjectEvent } from '#modules/webhooks/emit';
import { startEventSchedules } from './events';
import { filterIssues } from './filter';
import { checkFilter, EVENT_TYPES } from './options';

// Returns the call that takes the event schedules away again.
export function installSchedules(): () => void {
  setScheduleTypes(EVENT_TYPES);
  setScheduleOptionsCheck(checkFilter);
  setScheduleIssueFilter(filterIssues);
  const stopListening = onProjectEvent(startEventSchedules);
  return () => {
    stopListening();
    setScheduleTypes();
    setScheduleOptionsCheck();
    setScheduleIssueFilter();
  };
}
