import assert from "./support/assert";
import { createServer } from "node:http";
import { test } from "node:test";
import { listenOnFreePort, REFUSED_PORTS } from "../server/loopback-port";

test("every listed port is one fetch refuses to open", async () => {
  for (const port of REFUSED_PORTS)
    await assert.rejects(fetch(`http://127.0.0.1:${port}`), (error: Error) => (error.cause as Error).message === "bad port", String(port));
});

test("a free port that HTTP clients refuse is given back for one they can open", async () => {
  const server = createServer((_request, response) => response.end("reachable"));
  const listen = server.listen.bind(server), address = server.address.bind(server);
  let binds = 0;
  server.listen = ((...args: Parameters<typeof listen>) => { binds++; return listen(...args); }) as typeof server.listen;
  // The system chooses the port, so report a refused one for the first two binds.
  server.address = () => binds < 3 ? { ...address() as object, port: 6664 + binds } as ReturnType<typeof address> : address();
  try {
    const port = await listenOnFreePort(server);
    assert.equal(binds, 3);
    assert.equal(await (await fetch(`http://127.0.0.1:${port}`)).text(), "reachable");
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
});
