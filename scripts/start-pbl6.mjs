import net from "node:net";
import os from "node:os";
import { spawn } from "node:child_process";

const TARGET_HOST = "127.0.0.1";
const TARGET_PORT = 3100;
const LISTEN_HOST = "0.0.0.0";
const LISTEN_PORT = 3101;

function getFirstLanIp() {
  const ifaces = os.networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    for (const addr of entries || []) {
      if (addr.family === "IPv4" && !addr.internal && !addr.address.startsWith("169.254.")) {
        return addr.address;
      }
    }
  }
  return null;
}

const server = net.createServer((client) => {
  const upstream = net.connect(TARGET_PORT, TARGET_HOST);
  client.pipe(upstream);
  upstream.pipe(client);

  const cleanup = () => {
    client.destroy();
    upstream.destroy();
  };
  client.on("error", cleanup);
  upstream.on("error", cleanup);
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.log(`[pbl6-proxy] Port ${LISTEN_PORT} already active; reusing existing proxy.`);
  } else {
    console.warn(`[pbl6-proxy] Proxy error: ${err.message}`);
  }
});

server.listen(LISTEN_PORT, LISTEN_HOST, () => {
  const lanIp = getFirstLanIp();
  console.log(
    `[pbl6-proxy] Forwarding ${LISTEN_HOST}:${LISTEN_PORT} -> ${TARGET_HOST}:${TARGET_PORT}`
  );
  if (lanIp) {
    console.log(`[pbl6-proxy] Mobile LAN API: http://${lanIp}:${LISTEN_PORT}/api/v1`);
  }
});

const extraArgs = process.argv.slice(2);
const expoBin = process.platform === "win32" ? "npx.cmd" : "npx";
const child = spawn(expoBin, ["expo", "start", ...extraArgs], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    EXPO_PUBLIC_API_BASE_URL: `http://127.0.0.1:${LISTEN_PORT}/api/v1`,
  },
});

const shutdown = (code = 0) => {
  server.close();
  process.exit(code);
};

process.on("SIGINT", () => {
  child.kill("SIGINT");
  shutdown(0);
});
process.on("SIGTERM", () => {
  child.kill("SIGTERM");
  shutdown(0);
});
child.on("exit", (code) => shutdown(code ?? 0));

