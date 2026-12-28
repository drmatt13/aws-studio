import type { Response } from "express";
import { longJsonResponse } from "aws-studio/local/long-json-response";
import { EditError } from "aws-studio/source/io";
import type { InspectorDraftErrorReport } from "../shared/api";

function failure(error: unknown): { readonly status: number; readonly message: string } {
  const candidate = error instanceof EditError ? error.status : (error as { status?: unknown })?.status;
  return {
    status: typeof candidate === "number" && candidate >= 400 && candidate <= 599 ? candidate : 500,
    message: error instanceof Error ? error.message : String(error),
  };
}

/** For work that can outlast a browser's wait. A failure after the first heartbeat arrives as `{ error }` with status 200. */
export function sendLongJson(response: Response, run: () => unknown | Promise<unknown>, heartbeatMs?: number): void {
  const reply = longJsonResponse(response, heartbeatMs);
  Promise.resolve().then(run).then(
    body => reply.send(200, body),
    (error: unknown) => { const { status, message } = failure(error); reply.send(status, { error: message }); },
  );
}

/** Validation can throw before it returns a Promise. Both paths share one JSON contract. */
export function sendJson(response: Response, run: () => unknown | Promise<unknown>, draftErrorReport?: () => InspectorDraftErrorReport | undefined): void {
  Promise.resolve().then(run).then(
    body => { if (!response.destroyed) response.json(body); },
    (error: unknown) => {
      if (response.destroyed) return;
      const { status, message } = failure(error);
      const inspectorDraftError = draftErrorReport?.();
      response.status(status).json({ error: message, ...(inspectorDraftError ? { inspectorDraftError } : {}) });
    },
  );
}
