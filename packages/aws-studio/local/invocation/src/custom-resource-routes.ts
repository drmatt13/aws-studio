import { randomUUID } from "node:crypto";
import type { Express } from "express";
import { CUSTOM_RESOURCE_OPERATIONS, type CustomResourceEvent, type CustomResourceOperation, type CustomResourceTrigger, type LambdaTarget } from "aws-studio/config";
import { withDevelopmentObservation } from "aws-studio/development-logs";
import { longJsonResponse } from "aws-studio/local/long-json-response";

interface CustomResourceRunner {
  /** The locally enabled functions of one trigger. */
  targets(trigger: CustomResourceTrigger): readonly LambdaTarget[];
  invoke(target: LambdaTarget, event: CustomResourceEvent): Promise<unknown>;
  closing(): boolean;
}

export function registerCustomResourceRoutes(app: Express, runner: CustomResourceRunner, heartbeatMs?: number): void {
  let running = false;
  app.post("/custom-resources/run", async (request, response) => {
    if (request.get("origin") !== undefined || !/^127\.0\.0\.1:\d+$/.test(request.get("host") ?? "")) {
      response.status(403).json({ error: "Use the Studio API to run local Custom Resources." });
      return;
    }
    const body = request.body as { operation?: unknown; expectedTargets?: unknown; targets?: unknown } | undefined;
    if (!request.is("application/json") || !body || Object.keys(body).some(key => !["operation", "expectedTargets", "targets"].includes(key)) ||
        (body.operation !== "invoke" && !CUSTOM_RESOURCE_OPERATIONS.includes(body.operation as CustomResourceOperation)) ||
        !Array.isArray(body.expectedTargets) || !body.expectedTargets.every(target => typeof target === "string")) {
      response.status(400).json({ error: "Choose a Custom Resource operation and provide the current target inventory." });
      return;
    }
    if (running) {
      response.status(409).json({ error: "A Custom Resource test is already running in this checkout." });
      return;
    }
    const operation = body.operation as CustomResourceEvent["operation"];
    // Run-once functions have their own inventory, so no lifecycle request can reach one.
    const inventory = [...runner.targets(operation === "invoke" ? "manual" : "lifecycle")].sort();
    const expected = [...body.expectedTargets].sort();
    if (!inventory.length || inventory.length !== expected.length || inventory.some((target, index) => target !== expected[index])) {
      response.status(409).json({ error: "Local Custom Resource declarations are out of sync with the map. Wait for source sync and retry." });
      return;
    }
    const targets = body.targets === undefined ? inventory : body.targets;
    if (operation === "invoke" && (!Array.isArray(body.targets) || body.targets.length !== 1)) {
      response.status(409).json({ error: "Choose one function to run." });
      return;
    }
    if (!Array.isArray(targets) || (targets.length !== 1 && targets.length !== inventory.length) ||
        new Set(targets).size !== targets.length || targets.some(target => typeof target !== "string" || !inventory.includes(target as LambdaTarget))) {
      response.status(409).json({ error: "Choose one locally enabled Custom Resource or include every locally enabled Custom Resource once." });
      return;
    }
    const operationId = randomUUID();
    const event: CustomResourceEvent = { mode: "dev", operation, operationId };
    const results: { target: LambdaTarget; status: "succeeded" | "failed" | "cancelled" }[] = [];
    running = true;
    const reply = longJsonResponse(response, heartbeatMs);
    try {
      await withDevelopmentObservation({ correlation: { traceId: operationId } }, async () => {
        for (const target of targets as readonly LambdaTarget[]) {
          if (runner.closing()) {
            results.push({ target, status: "cancelled" });
            continue;
          }
          try {
            await runner.invoke(target, event);
            results.push({ target, status: "succeeded" });
          } catch {
            results.push({ target, status: runner.closing() ? "cancelled" : "failed" });
          }
        }
      });
      reply.send(200, { operation, operationId, results });
    } finally {
      reply.stop();
      running = false;
    }
  });
}
