import { isProductionRuntime, isTruthyEnv } from "@/lib/runtime-env";
import { authorizeBearerEnv, type SecretDenial } from "@/lib/route-secret";
import { err, ok, type Result } from "@/lib/result";

export type McpRouteDenial = SecretDenial | { status: 503; error: string };

export function authorizeMcpRoute(headers: Headers): Result<"authorized", McpRouteDenial> {
  const secretConfigured =
    (process.env.MCP_AUTH_SECRET?.trim() ?? "").length > 0;

  if (secretConfigured) {
    return authorizeBearerEnv(headers, "MCP_AUTH_SECRET", "not-found");
  }

  if (!isProductionRuntime()) {
    return ok("authorized");
  }

  if (isTruthyEnv("MCP_PUBLIC_READONLY")) {
    return ok("authorized");
  }

  return err({
    status: 503,
    error:
      "MCP is disabled until MCP_AUTH_SECRET is configured (or set MCP_PUBLIC_READONLY=true to opt into unauthenticated access).",
  });
}

export const MCP_MAX_REQUEST_BODY_BYTES = 256 * 1024;

export function assertMcpContentLengthWithinLimit(
  request: Request,
  maxBytes: number = MCP_MAX_REQUEST_BODY_BYTES,
): Result<"ok", { status: 413; error: string }> {
  if (request.method.toUpperCase() !== "POST") {
    return ok("ok");
  }

  const lengthHeader = request.headers.get("content-length");
  if (!lengthHeader) {
    return ok("ok");
  }

  const length = Number.parseInt(lengthHeader, 10);
  if (Number.isFinite(length) && length > maxBytes) {
    return err({
      status: 413,
      error: `Request body exceeds ${maxBytes} bytes.`,
    });
  }

  return ok("ok");
}