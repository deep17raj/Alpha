import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { config, ROOT } from "./config.js";
import { createClient } from "./telegraph.js";
import { verifyClaim, listRecords, InputError } from "./verify.js";
import { tokenMatches, startupProblem } from "./auth.js";
import { listFollowUps, followUpRecords, loadRecord, validRecordId } from "./followup.js";

const problem = startupProblem(config);
if (problem) {
  console.error(problem);
  process.exit(1);
}

const MAX_BODY = 16 * 1024;
const EXPLORERS = {
  "eip155:84532": "https://sepolia.basescan.org/tx/",
  "eip155:11155111": "https://sepolia.etherscan.io/tx/",
};
const pagePath = join(ROOT, "public", "index.html");

let client = null;
let clientError = null;
try {
  client = createClient();
} catch (err) {
  clientError = err.message;
}

let busy = false;

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
  });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new InputError("request body too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(new InputError("body must be valid JSON"));
      }
    });
    req.on("error", reject);
  });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && url.pathname === "/") return send(res, 200, readFileSync(pagePath, "utf8"), "text/html; charset=utf-8");

    if (req.method === "GET" && url.pathname === "/api/config") {
      return send(res, 200, {
        network: config.networkLabel,
        explorerTx: EXPLORERS[config.network] ?? null,
        authRequired: Boolean(config.accessToken),
        ownMinerIds: config.ownMinerIds,
        wallet: client?.address ?? null,
        walletError: clientError,
        maxPaymentUsdc: config.maxAmountPerPayment,
        spendCapUsdc: config.spendCapUsdc,
        committedUsdc: client?.committed() ?? 0,
      });
    }

    if (req.method === "GET" && url.pathname === "/api/records") return send(res, 200, listRecords(20));

    if (req.method === "POST" && url.pathname === "/api/verify") {
      if (!tokenMatches(req.headers["x-access-token"], config.accessToken)) {
        return send(res, 401, { error: "A valid access token is required to run a verification. Saved records are still viewable.", authRequired: true, chargedAnything: false });
      }
      if (!client) return send(res, 503, { error: clientError || "client unavailable" });
      if (busy) return send(res, 429, { error: "A verification is already running. Try again in a moment." });
      const input = await readJson(req);
      busy = true;
      try {
        if (url.searchParams.get("stream") !== "1") return send(res, 200, await verifyClaim(client, input));
        res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        const emit = (ev) => res.write(JSON.stringify(ev) + "\n");
        try {
          emit({ type: "done", record: await verifyClaim(client, input, { onProgress: emit }) });
        } catch (err) {
          emit({ type: "error", error: err.message, chargedAnything: err instanceof InputError ? false : undefined });
        }
        return res.end();
      } finally {
        busy = false;
      }
    }

    const fu = url.pathname.match(/^\/api\/followups\/([^/]+)$/);
    if (req.method === "GET" && fu) {
      if (!validRecordId(fu[1])) return send(res, 400, { error: "invalid record id" });
      return send(res, 200, listFollowUps(fu[1]));
    }

    if (req.method === "POST" && url.pathname === "/api/followup") {
      if (!tokenMatches(req.headers["x-access-token"], config.accessToken)) {
        return send(res, 401, { error: "A valid access token is required to buy a price. Saved records are still viewable.", authRequired: true, chargedAnything: false });
      }
      if (!client) return send(res, 503, { error: clientError || "client unavailable" });
      if (busy) return send(res, 429, { error: "Another purchase is already running. Try again in a moment." });
      const { id } = await readJson(req);
      const record = loadRecord(id);
      if (!record) return send(res, 404, { error: "record not found", chargedAnything: false });
      busy = true;
      try {
        const out = await followUpRecords(client, [record]);
        if (!out.entries.length) return send(res, 422, { error: out.skipped[0]?.reason || "could not measure", chargedAnything: out.purchases.some((p) => p.ok) });
        return send(res, 200, out.entries[0]);
      } finally {
        busy = false;
      }
    }

    return send(res, 404, { error: "not found" });
  } catch (err) {
    if (err instanceof InputError) return send(res, 400, { error: err.message, chargedAnything: false });
    return send(res, 500, { error: err.message });
  }
});

server.listen(config.port, config.host, () => {
  console.log(`Alpha Intelligence UI: http://${config.host}:${config.port}${config.accessToken ? " (access token required to verify)" : ""}`);
  console.log(client ? `Wallet ${client.address} on ${config.networkLabel}` : `No wallet: ${clientError}`);
});
