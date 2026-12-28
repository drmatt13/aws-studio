import { CUSTOM_RESOURCE_OPERATIONS, type CustomResourceOperation } from "aws-studio/config";
import { EditError } from "aws-studio/source/io";
import { localCustomResourceTargets, type CustomResourceRunResult } from "../shared/custom-resources";
import type { LocalRunView } from "../shared/deploy";
import type { Snapshot } from "../shared/model";

interface CustomResourceRunContext {
  snapshot(): Snapshot | undefined;
  localStatus(): Promise<LocalRunView>;
  runnerOrigin(local: LocalRunView): Promise<string>;
  fetch?: typeof fetch;
}

export async function runLocalCustomResources(value: unknown, context: CustomResourceRunContext): Promise<CustomResourceRunResult> {
  const request = value as { mode?: unknown; operation?: unknown; revision?: unknown; targets?: unknown } | undefined;
  if (!request || Object.keys(request).some(key => !["mode", "operation", "revision", "targets"].includes(key)) || request.mode !== "dev" ||
      (request.operation !== "invoke" && !CUSTOM_RESOURCE_OPERATIONS.includes(request.operation as CustomResourceOperation)) || typeof request.revision !== "string") {
    throw new EditError(400, "Choose Create, Modify, or Delete in Development declaration mode.");
  }
  const snapshot = context.snapshot();
  const model = snapshot?.models.dev;
  if (!snapshot || !model || model.status !== "ok" || model.stale || snapshot.revision !== request.revision) {
    throw new EditError(409, "Refresh the Development map before testing Custom Resources.");
  }
  const once = request.operation === "invoke";
  const expectedTargets = localCustomResourceTargets(model, once ? "manual" : "lifecycle");
  if (once && (!Array.isArray(request.targets) || request.targets.length !== 1 || !expectedTargets.includes(request.targets[0]))) {
    throw new EditError(409, "Choose one function to run. It needs to be enabled locally and set to Run once.");
  }
  if (!expectedTargets.length) throw new EditError(409, "No locally enabled Custom Resources are declared.");
  const targets = request.targets === undefined ? expectedTargets : request.targets;
  if (!Array.isArray(targets) || (targets.length !== 1 && targets.length !== expectedTargets.length) ||
      new Set(targets).size !== targets.length || targets.some(target => !expectedTargets.includes(target))) {
    throw new EditError(409, "Choose one locally enabled Custom Resource or include every locally enabled Custom Resource once.");
  }
  const useDefaultOrder = !once && targets.length === expectedTargets.length && targets.every((target, index) => target === expectedTargets[index]);
  const local = await context.localStatus();
  if (local.lifecycle !== "running" || local.operation || local.observationProblem || local.ownershipConflict) {
    throw new EditError(409, "Run the local stack before testing Custom Resources.");
  }
  const origin = await context.runnerOrigin(local);
  const current = context.snapshot();
  if (!current || current.revision !== snapshot.revision || current.models.dev.status !== "ok" || current.models.dev.stale) {
    throw new EditError(409, "Development declarations changed. Refresh the map before testing Custom Resources.");
  }
  let response: Response;
  try {
    response = await (context.fetch ?? fetch)(new URL("/custom-resources/run", origin), {
      method: "POST",
      redirect: "error",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ operation: request.operation, expectedTargets, ...(!useDefaultOrder && { targets }) }),
    });
  } catch {
    throw new EditError(503, "The local runner became unavailable. Check Development Logs before starting another test.");
  }
  if (response.status === 404) {
    await response.body?.cancel();
    throw new EditError(409, "The local runner does not support Custom Resource tests. Update the project's framework and restart the local stack.");
  }
  const payload: unknown = await response.json().catch(() => undefined);
  const batch = payload && typeof payload === "object" ? payload as CustomResourceRunResult | { error?: unknown } : undefined;
  if (!useDefaultOrder && response.status === 400 && batch && "error" in batch &&
      batch.error === "Choose a Custom Resource operation and provide the current target inventory.") {
    throw new EditError(409, "Update the project's framework and restart the local stack to run a single Custom Resource or change the batch order.");
  }
  if (!response.ok) throw new EditError(response.status, batch && "error" in batch && typeof batch.error === "string"
    ? batch.error : "The local runner could not test Custom Resources.");
  if (!batch || !("results" in batch) || batch.operation !== request.operation || typeof batch.operationId !== "string" ||
      !Array.isArray(batch.results) || batch.results.length !== targets.length ||
      batch.results.some((result, index) => result?.target !== targets[index] || !["succeeded", "failed", "cancelled"].includes(result.status))) {
    throw new EditError(502, "The local runner did not return a complete Custom Resource result. Check Development Logs for the invocations.");
  }
  return batch;
}
