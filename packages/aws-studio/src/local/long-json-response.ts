import type { ServerResponse } from "node:http";

/** Well inside the five minutes that Node's fetch and browsers wait for a silent response. */
const HEARTBEAT_MS = 30_000;

/**
 * Answer a request with JSON, however long the answer takes. A reply that is ready
 * early keeps its own status. After that the headers go out as 200, followed by
 * spaces, which JSON allows before a value. A late failure is then in the body only.
 */
export function longJsonResponse(response: ServerResponse, heartbeatMs = HEARTBEAT_MS): {
  send(status: number, body: unknown): void;
  stop(): void;
} {
  const head = (status: number) => response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  const timer = setInterval(() => {
    if (response.destroyed || response.writableEnded) return;
    if (!response.headersSent) head(200);
    response.write(" ");
  }, heartbeatMs);
  const stop = () => clearInterval(timer);
  response.once("close", stop);
  return {
    stop,
    send(status, body) {
      stop();
      if (response.destroyed || response.writableEnded) return;
      if (!response.headersSent) head(status);
      response.end(JSON.stringify(body));
    },
  };
}
