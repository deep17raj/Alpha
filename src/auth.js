import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s) => createHash("sha256").update(String(s)).digest();

export function tokenMatches(provided, expected) {
  if (!expected) return true;
  if (!provided) return false;
  return timingSafeEqual(digest(provided), digest(expected));
}

export function isLoopback(host) {
  return ["127.0.0.1", "localhost", "::1"].includes(String(host).toLowerCase());
}

// A public server that can spend from a wallet must not start without a token.
export function startupProblem({ host, accessToken, allowOpen }) {
  if (isLoopback(host) || accessToken || allowOpen) return null;
  return `Refusing to listen on ${host} without ACCESS_TOKEN: anyone could spend from the wallet. Set ACCESS_TOKEN, or set ALLOW_PUBLIC_WITHOUT_TOKEN=1 to override.`;
}
