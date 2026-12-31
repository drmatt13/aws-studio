import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * The unprivileged ports that fetch and browsers refuse to open (the Fetch
 * standard's "bad ports"). Windows' default dynamic range starts above them, but
 * a range configured to start at 1024 hands them out like any other free port.
 */
export const REFUSED_PORTS: ReadonlySet<number> = new Set([
  1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080,
]);

/** Binds a free loopback port that an HTTP client can actually open. */
export async function listenOnFreePort(server: Server): Promise<number> {
  for (;;) {
    await new Promise<void>((resolve, reject) => {
      const failed = (error: Error) => { server.off("listening", bound); reject(error); };
      const bound = () => { server.off("error", failed); resolve(); };
      server.once("error", failed);
      server.once("listening", bound);
      server.listen(0, "127.0.0.1");
    });
    const { port } = server.address() as AddressInfo;
    if (!REFUSED_PORTS.has(port)) return port;
    await new Promise(resolve => server.close(resolve));
  }
}
