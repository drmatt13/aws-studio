import assert from "./support/assert";
import test from "node:test";
import { customResourceOutput, customResourceRunEvents } from "../shared/custom-resource-output";
import type { DevelopmentLogEvent } from "../shared/development-logs";
import { logEvent, logPage } from "./support/development-logs";

const record = (sequence: number, traceId: string, overrides: Partial<DevelopmentLogEvent>) => logEvent(sequence, {
  level: "info", outcome: undefined, message: undefined, details: undefined, correlation: { traceId, invocationId: `invocation-${traceId}` }, ...overrides,
});
const started = (sequence: number, traceId: string) => record(sequence, traceId, { kind: "lambda.invocation.started" });
const printed = (sequence: number, traceId: string, message: string, stream: "stdout" | "stderr" = "stdout") =>
  record(sequence, traceId, { kind: "lambda.output", stream, message, level: stream === "stderr" ? "error" : "info" });
const completed = (sequence: number, traceId: string) =>
  record(sequence, traceId, { kind: "lambda.invocation.completed", outcome: "succeeded", durationMs: 9472, details: { result: null } });
const text = (events: readonly DevelopmentLogEvent[]) => customResourceOutput(events).lines.map(line => line.text);

test("a run shows only its own lines, live from where the log ended and then by operation ID", () => {
  const before = [started(1, "old"), printed(2, "old", "Old line\n"), completed(3, "old")];
  const run = { target: "lambda:fixture-0", startedAt: 1, start: { sequence: 2 } };
  assert.deepEqual(customResourceRunEvents(logPage(before), run).length, 0, "a late record of the run before this one is not its output");

  const live = [...before, started(4, "new"), printed(5, "new", "Seeding {\n"), printed(6, "new", "  people: 5\n")];
  assert.deepEqual(text(customResourceRunEvents(logPage(live), run)), ["Seeding {", "  people: 5"], "indentation survives and line endings do not");
  assert.equal(customResourceOutput(customResourceRunEvents(logPage(live), run)).finished, false);

  const ended = [...live, completed(7, "new"), started(8, "later"), printed(9, "later", "Later line\n")];
  const own = customResourceOutput(customResourceRunEvents(logPage(ended), { ...run, operationId: "new", settledAt: 2 }));
  assert.deepEqual(own.lines.map(line => line.text), ["Seeding {", "  people: 5"]);
  assert.deepEqual({ finished: own.finished, earlier: own.earlier, durationMs: own.durationMs }, { finished: true, earlier: false, durationMs: 9472 });

  // The log could not be read before the run, so nothing is attributed until its ID arrives.
  assert.equal(customResourceRunEvents(logPage(live), { target: run.target, startedAt: 1 }).length, 0);
  assert.equal(customResourceRunEvents(logPage(ended), { target: run.target, startedAt: 1, operationId: "new" }).length, 4);
});

test("output longer than one page keeps following the run and says that earlier lines exist", () => {
  const page = { ...logPage([printed(201, "new", "Row 201\n"), printed(202, "new", "Row 202\n")]), olderCursor: "older" };
  const output = customResourceOutput(customResourceRunEvents(page, { target: "lambda:fixture-0", startedAt: 1, start: { sequence: 1 } }));
  assert.deepEqual(output.lines.map(line => line.text), ["Row 201", "Row 202"]);
  assert.equal(output.earlier, true);
});

test("a failed run ends with its error, and a silent one is told apart from an unrecorded one", () => {
  const failed = customResourceOutput([started(1, "run"), printed(2, "run", "Retrying\n", "stderr"), record(3, "run", {
    kind: "lambda.invocation.failed", level: "error", outcome: "failed", durationMs: 40,
    details: { error: { name: "Error", message: "Pool is missing", stack: "Error: Pool is missing\n    at lambdaHandler (index.ts:9:11)" } },
  })]);
  assert.deepEqual(failed.lines.map(({ text, tone }) => [text, tone]), [
    ["Retrying", "warning"], ["Error: Pool is missing", "error"], ["    at lambdaHandler (index.ts:9:11)", "muted"],
  ]);
  assert.equal(failed.finished, true);
  const withoutStack = customResourceOutput([record(1, "run", { kind: "lambda.invocation.timed-out", level: "error", outcome: "failed", details: { error: { message: "Timed out" } } })]);
  assert.deepEqual(withoutStack.lines.map(line => line.text), ["Timed out"]);

  const silent = customResourceOutput([started(1, "run"), completed(2, "run")]);
  assert.deepEqual({ lines: silent.lines.length, observed: silent.observed, finished: silent.finished }, { lines: 0, observed: true, finished: true });
  assert.equal(customResourceOutput([]).observed, false);
});
