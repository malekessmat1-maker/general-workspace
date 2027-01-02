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
      if (found.status === 200) return found.data;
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
    /** Resolves with { StatusCode } when the container exits. Call before start (next-exit), so a fast exit isn't missed. */
    wait: (id) => ok("POST", `/containers/${id}/wait?condition=next-exit`, undefined, { timeoutMs: 0 }),
    kill: (id) => request("POST", `/containers/${id}/kill?signal=SIGKILL`),
    remove: (id) => request("DELETE", `/containers/${id}?force=1&v=1`),
  };
}
