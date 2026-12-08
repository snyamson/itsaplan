export interface WorkflowStep {
  agentId: number;
  task: string;
  // Set on a reviewing step: the earlier step it can send the work back to.
  backTo?: number;
}

export const MAX_STEPS = 10;
export const MAX_SEND_BACKS = 3;
// Reviewers whose ranges overlap multiply each other's rounds.
export const MAX_AGENT_RUNS = 40;
const HANDOFF_LIMIT = 20_000;

export type Verdict = { approved: true; notes: string } | { approved: false; notes: string };

// The reviewer's last line decides. Anything else is no verdict, never an approval.
export function readVerdict(output: string): Verdict | null {
  const lines = output.trim().split('\n');
  const last = (lines.pop() ?? '')
    .replace(/[*_`#.!]/g, '')
    .trim()
    .toUpperCase();
  if (last !== 'APPROVE' && last !== 'SEND BACK') return null;
  return { approved: last === 'APPROVE', notes: lines.join('\n').trim() };
}

const cut = (text: string) =>
  text.length > HANDOFF_LIMIT ? `${text.slice(0, HANDOFF_LIMIT)}\n[cut]` : text;

const part = (title: string, text: string) => (text ? `${title}:\n${cut(text)}` : '');

const VERDICT_RULE =
  'You are reviewing this work. Say what you found, then end your answer with one line that ' +
  'is exactly APPROVE or SEND BACK. After SEND BACK your notes go to whoever fixes it.';

export interface Handoff {
  // What the start of the run sent: the issue event or the webhook's body.
  input?: string;
  work?: string;
  notes?: string;
}

export function stepPrompt(step: WorkflowStep, handoff: Handoff, fixing = false): string {
  return [
    step.task,
    handoff.input ?? '',
    part(fixing ? 'Your last result' : 'Result of the step before', handoff.work ?? ''),
    part(
      fixing ? 'It was sent back with these notes' : "The reviewer's notes",
      handoff.notes ?? '',
    ),
    step.backTo === undefined ? '' : VERDICT_RULE,
  ]
    .filter(Boolean)
    .join('\n\n');
}
