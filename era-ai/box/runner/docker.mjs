import http from "node:http";

/** A tiny Docker Engine API client over the unix socket (no dependencies). Unversioned paths use the daemon's API version. */
export function dockerClient(socketPath = process.env.DOCKER_SOCKET || "/var/run/docker.sock") {
  function request(method, path, body, { timeoutMs = 30_000 } = {}) {
    return new Promise((resolve, reject) => {
      const payload = body === undefined ? null : Buffer.from(JSON.stringify(body));
      const req = http.request({
        socketPath, method, path,
        headers: payload ? { "Content-Type": "application/json", "Content-Length": payload.length } : {},
        // A fresh connection per call: Node's global agent closes idle sockets after 5 s, which would cut the long wait.
        agent: false,
      }, (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let data = null;
          try {
            data = text ? JSON.parse(text) : null;
          } catch {
            data = { message: text.slice(0, 300) };
          }
          resolve({ status: res.statusCode ?? 0, data });
        });
        res.on("error", reject);
      });
      req.setTimeout(timeoutMs); // 0 = no timeout (the wait for a job to exit)
      req.on("timeout", () => req.destroy(new Error(`docker ${method} ${path} timed out`)));
      req.on("error", reject);
      if (payload) req.write(payload);
      req.end();
    });
  }

  const ok = async (method, path, body, opts) => {
    const res = await request(method, path, body, opts);
    if (res.status >= 300) throw new Error(`docker ${method} ${path.split("?")[0]}: ${res.status} ${res.data?.message ?? ""}`.trim());
    return res.data;
  };

  return {
    request,
    ping: () => ok("GET", "/_ping"),
    inspectImage: (image) => ok("GET", `/images/${encodeURIComponent(image)}/json`),
    async ensureNetwork(name, subnet, bridgeName) {
      const found = await request("GET", `/networks/${encodeURIComponent(name)}`);
      if (found.status === 200) {
        // The host firewall goes by the bridge's name: on any other, jobs would run without it.
        const bridge = found.data?.Options?.["com.docker.network.bridge.name"];
        if (bridge !== bridgeName) throw new Error(`the Docker network ${name} is on bridge ${bridge ?? "(unnamed)"}, not ${bridgeName}: remove it (docker network rm ${name}) and start the runner again`);
        return found.data;
      }
      return ok("POST", "/networks/create", {
        Name: name,
        Driver: "bridge",
        CheckDuplicate: true,
        Internal: false, // egress to the internet (NAT); no route to other Docker networks
        EnableIPv6: false,
        Labels: { "era-box": "1" },
        Options: {
          "com.docker.network.bridge.enable_icc": "false", // jobs can't reach each other
          "com.docker.network.bridge.name": bridgeName, // a fixed interface name for host firewall rules
        },
        IPAM: subnet ? { Config: [{ Subnet: subnet }] } : undefined,
      });
    },
    listByLabel: (label) => ok("GET", `/containers/json?all=1&filters=${encodeURIComponent(JSON.stringify({ label: [label] }))}`),
    create: (name, config) => ok("POST", `/containers/create?name=${encodeURIComponent(name)}`, config),
    start: (id) => ok("POST", `/containers/${id}/start`),
    /**
     * Resolves when a started container has ended, however long that takes: { exitCode, oom }. exitCode is null when the
     * container is gone. The answer always comes from inspecting it, so a dropped connection is never taken for an exit.
     */
    async ended(id) {
      for (;;) {
        await ok("POST", `/containers/${id}/wait`, undefined, { timeoutMs: 0 }).catch(() => undefined);
        const res = await request("GET", `/containers/${id}/json`).catch(() => null);
        if (res?.status === 404) return { exitCode: null, oom: false };
        const state = res?.status === 200 ? res.data?.State : null;
        if (state && !state.Running) return { exitCode: state.ExitCode, oom: state.OOMKilled };
        await new Promise((r) => setTimeout(r, 1000));
      }
    },
    kill: (id) => request("POST", `/containers/${id}/kill?signal=SIGKILL`),
    /** Removes a container and its scratch volume. One that's already gone (404) is fine. */
    async remove(id) {
      const res = await request("DELETE", `/containers/${id}?force=1&v=1`);
      if (res.status >= 300 && res.status !== 404) throw new Error(`docker DELETE /containers/${id}: ${res.status} ${res.data?.message ?? ""}`.trim());
    },
  };
}
