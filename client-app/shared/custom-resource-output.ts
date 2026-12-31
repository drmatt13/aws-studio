import { summarizeDevelopmentLogOperation } from "./development-log-operations";
import type { DevelopmentLogEvent, DevelopmentLogPage } from "./development-logs";

/** Where the function's log ended just before a run, so the run's own records can be told apart while it works. */
export interface CustomResourceRunStart {
  readonly sequence: number;
  readonly runId?: string;
}

/** One function's part of a run. `startedAt` is its identity: only one run happens at a time. */
export interface CustomResourceRunLog {
  readonly target: string;
  readonly startedAt: number;
  readonly start?: CustomResourceRunStart;
  /** The runner's own ID for the run. It arrives with the result. */
  readonly operationId?: string;
  readonly settledAt?: number;
}

/** The records of this run alone. The runner tags them with its operation ID as their trace. */
export function customResourceRunEvents(page: DevelopmentLogPage, run: CustomResourceRunLog): readonly DevelopmentLogEvent[] {
  const events = [...page.entries].sort((a, b) => a.ingestSequence - b.ingestSequence);
  const own = run.operationId ? events.filter(event => event.correlation.traceId === run.operationId) : [];
  if (own.length || !run.start) return own;
  const { sequence } = run.start;
  const later = events.filter(event => event.ingestSequence > sequence);
  // Late records of the run before this one can still arrive, so follow the newest invocation.
  const first = [...later].reverse().find(event => event.kind === "lambda.invocation.started") ?? (page.olderCursor ? later.at(-1) : undefined);
  return first ? later.filter(event => event.correlation.traceId === first.correlation.traceId) : [];
}

export interface CustomResourceOutputLine {
  readonly id: string;
  readonly text: string;
  readonly tone?: "warning" | "error" | "muted";
}

export interface CustomResourceOutput {
  readonly lines: readonly CustomResourceOutputLine[];
  readonly observed: boolean;
  readonly finished: boolean;
  /** Output from before the first record that was read. */
  readonly earlier: boolean;
  readonly durationMs?: number;
}

const field = (value: unknown, key: string): unknown =>
  value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined;

/** What the function printed, then the error that ended it. */
export function customResourceOutput(events: readonly DevelopmentLogEvent[]): CustomResourceOutput {
  const summary = summarizeDevelopmentLogOperation(events);
  const lines: CustomResourceOutputLine[] = [];
  for (const event of events) {
    if (event.stream !== "event" && event.message !== undefined) {
      lines.push({ id: event.eventId, text: event.message.replace(/\r?\n$/, ""), ...(event.stream === "stderr" && { tone: "warning" as const }) });
      continue;
    }
    const error = field(event.details, "error");
    if (event.level !== "error" || error === undefined) continue;
    const stack = field(error, "stack"), message = field(error, "message");
    const text = typeof stack === "string" && stack ? stack : typeof message === "string" ? message : typeof error === "string" ? error : undefined;
    text?.split(/\r?\n/).forEach((line, index) => lines.push({ id: `${event.eventId}:${index}`, text: line, tone: /^\s+at /.test(line) ? "muted" : "error" }));
  }
  return {
    lines,
    observed: events.length > 0,
    finished: summary.endedAt !== undefined,
    earlier: events.length > 0 && summary.missingStart,
    ...(summary.durationMs !== undefined && { durationMs: summary.durationMs }),
  };
}
