import type { ActionFailure } from "@/lib/schemas";

/** Bentuk gagal yang sama dengan server action, supaya form tidak berubah di fase 2. */
export function failure(error: {
  issues: { path: PropertyKey[]; message: string }[];
}): ActionFailure {
  const fieldErrors: Record<string, string[]> = {};
  for (const { path, message } of error.issues) {
    (fieldErrors[String(path[0] ?? "root")] ??= []).push(message);
  }
  return { ok: false, error: "Periksa lagi isian Anda", fieldErrors };
}
