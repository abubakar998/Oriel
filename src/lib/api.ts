import { NextResponse } from "next/server";
import { ZodError } from "zod";

/** Standard JSON success response. */
export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

/** Standard JSON error response. */
export function fail(message: string, status = 400, extra?: unknown) {
  return NextResponse.json({ error: message, details: extra }, { status });
}

/**
 * Wraps a route handler with consistent error handling so validation and
 * unexpected errors return clean JSON instead of leaking stack traces.
 */
export function handleError(err: unknown) {
  if (err instanceof ZodError) {
    return fail("Validation failed", 422, err.flatten().fieldErrors);
  }
  console.error("[api] unhandled error:", err);
  return fail("Something went wrong", 500);
}
