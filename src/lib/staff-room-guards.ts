import { headers } from "next/headers";
import { checkStaffRoomRateLimit } from "@/lib/staff-room-rate-limit";
import { err, ok, type Result } from "@/lib/result";
import { staffQuestionSchema } from "@/lib/camp-swarm-talk";

export type StaffRoomGuardDenial = {
  status: 400 | 403 | 429;
  error: string;
  retryAfterSec?: number;
};

export function clientIpFromHeaders(headerStore: Headers): string {
  const forwarded = headerStore.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headerStore.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export async function resolveStaffRoomClientKey(): Promise<string> {
  const headerStore = await headers();
  return clientIpFromHeaders(headerStore);
}

export function validateStaffRoomQuestion(
  question: unknown,
): Result<string, StaffRoomGuardDenial> {
  const parsed = staffQuestionSchema.safeParse(
    typeof question === "string" ? question : "",
  );
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "Invalid staff room question";
    return err({ status: 400, error: message });
  }
  return ok(parsed.data);
}

export async function enforceStaffRoomGuards(
  question: unknown,
): Promise<Result<string, StaffRoomGuardDenial>> {
  const validated = validateStaffRoomQuestion(question);
  if (!validated.ok) return validated;

  const clientKey = await resolveStaffRoomClientKey();
  const rate = await checkStaffRoomRateLimit(clientKey);
  if (!rate.ok) {
    return err({
      status: rate.error.status,
      error: rate.error.error,
      retryAfterSec: rate.error.retryAfterSec,
    });
  }

  return ok(validated.value);
}