import { afterEach, describe, expect, it, vi } from "vitest";
import {
  assertMcpContentLengthWithinLimit,
  authorizeMcpRoute,
  MCP_MAX_REQUEST_BODY_BYTES,
} from "@/lib/mcp-route-auth";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("authorizeMcpRoute", () => {
  it("stays open in local development when no secret is configured", () => {
    vi.stubEnv("NODE_ENV", "development");
    const result = authorizeMcpRoute(new Headers());
    expect(result).toEqual({ ok: true, value: "authorized" });
  });

  it("fails closed in production without MCP_AUTH_SECRET", () => {
    vi.stubEnv("NODE_ENV", "production");
    const result = authorizeMcpRoute(new Headers());
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.status).toBe(503);
    }
  });

  it("allows production opt-in when MCP_PUBLIC_READONLY is true", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("MCP_PUBLIC_READONLY", "true");
    const result = authorizeMcpRoute(new Headers());
    expect(result).toEqual({ ok: true, value: "authorized" });
  });

  it("requires bearer auth when MCP_AUTH_SECRET is set", () => {
    vi.stubEnv("MCP_AUTH_SECRET", "lake-mcp-token");
    const missing = authorizeMcpRoute(new Headers());
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.status).toBe(401);
    }

    const authorized = authorizeMcpRoute(
      new Headers({ authorization: "Bearer lake-mcp-token" }),
    );
    expect(authorized).toEqual({ ok: true, value: "authorized" });
  });
});

describe("assertMcpContentLengthWithinLimit", () => {
  it("rejects oversized POST bodies via Content-Length", () => {
    const request = new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: {
        "content-length": String(MCP_MAX_REQUEST_BODY_BYTES + 1),
      },
    });

    const result = assertMcpContentLengthWithinLimit(request);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.status).toBe(413);
    }
  });
});