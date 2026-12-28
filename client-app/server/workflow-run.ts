import { assertPayloadWithinLimit } from "aws-studio/config";
import { EditError } from "aws-studio/source/io";
import type { LocalRunView } from "../shared/deploy";
import { localWorkRefusal } from "../shared/local-lifecycle";
import type { Snapshot } from "../shared/model";
import type { LocalWorkflowRunRequest, LocalWorkflowRunResult } from "../shared/workflow-run";
import type { CommandResult } from "./deploy/process";

interface WorkflowRunContext {
  snapshot(): Snapshot | undefined;
  localStatus(): Promise<LocalRunView>;
  runnerCommand(local: LocalRunView): Promise<(script: string, input: string) => Promise<CommandResult>>;
}

// The tether's stdin stays open for the life of the command. Read one line so
// input travels over the Docker attach stream and never appears in command arguments.
const runWorkflowScript = `
const { createInterface } = require('node:readline');
const reader = createInterface({ input: process.stdin, terminal: false });
reader.once('line', async (body) => {
  reader.close();
  process.stdin.destroy();
  try {
    const response = await fetch('http://127.0.0.1:' + Number(process.env.PORT ?? '8090') + '/workflows/run', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { 'content-type': 'application/json' }, body,
    });
    const payload = await response.json().catch(() => undefined);
    console.log(JSON.stringify({ status: response.status, payload }));
  } catch { process.exitCode = 1; }
});`;

function readRequest(value: unknown): LocalWorkflowRunRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new EditError(400, "Choose a workflow in Development and supply JSON input.");
  }
  const request = value as Partial<LocalWorkflowRunRequest>;
  if (request.mode !== "dev" || typeof request.revision !== "string" || typeof request.target !== "string" ||
      !Object.hasOwn(request, "input") || Object.keys(request).length !== 4) {
    throw new EditError(400, "Choose a workflow in Development and supply JSON input.");
  }
  try { assertPayloadWithinLimit(request.input, "Workflow input"); }
  catch (error) { throw new EditError(400, error instanceof Error ? error.message : "Supply valid workflow input under 256 KiB."); }
  return { mode: request.mode, revision: request.revision, target: request.target, input: request.input };
}

function developmentModel(snapshot: Snapshot | undefined, revision: string) {
  const model = snapshot?.models.dev;
  if (snapshot?.revision !== revision || model?.status !== "ok" || model.stale) {
    throw new EditError(409, "Refresh the Development map before invoking the workflow.");
  }
  return model;
}

export async function runLocalWorkflow(value: unknown, context: WorkflowRunContext): Promise<LocalWorkflowRunResult> {
  const request = readRequest(value);
  const model = developmentModel(context.snapshot(), request.revision);
  if (!model.targets.some(target => target.ref === request.target && target.kind === "workflow" && target.lanes.local)) {
    throw new EditError(409, "Choose a workflow enabled for local execution.");
  }
  const local = await context.localStatus();
  const refusal = localWorkRefusal(local, "invoking the workflow");
  if (refusal) throw new EditError(409, refusal);
  const runner = await context.runnerCommand(local);
  developmentModel(context.snapshot(), request.revision);

  let result: CommandResult | undefined;
  try { result = await runner(runWorkflowScript, JSON.stringify({ target: request.target, input: request.input })); }
  catch { /* A closed connection may still have accepted the execution. */ }
  const unknown = "Studio could not confirm the workflow started. Check Development Logs before trying again.";
  if (result?.code !== 0) throw new EditError(503, unknown);
  let envelope: { status?: number; payload?: { error?: string; executionId?: string } } | undefined;
  try { envelope = JSON.parse(result.stdout); } catch { /* Unrecognized runner response. */ }
  if (envelope?.status === 404) {
    throw new EditError(409, "Update the project's framework and restart the local stack to invoke workflows from Studio.");
  }
  if (envelope?.status === 400 && typeof envelope.payload?.error === "string") throw new EditError(400, envelope.payload.error);
  if (envelope?.status === 409 && typeof envelope.payload?.error === "string") throw new EditError(409, envelope.payload.error);
  if (envelope?.status !== 202 || typeof envelope.payload?.executionId !== "string" || !envelope.payload.executionId) {
    throw new EditError(502, unknown);
  }
  return { executionId: envelope.payload.executionId };
}
