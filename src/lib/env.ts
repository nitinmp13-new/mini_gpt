import { z } from "zod";

const EnvSchema = z.object({
  AUTH_SECRET: z.string().min(1),
  AUTH_GOOGLE_ID: z.string().min(1),
  AUTH_GOOGLE_SECRET: z.string().min(1),
  DATABASE_URL: z.string().url(),
  GEMINI_API_KEY: z.string().min(1),
  CREDS_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "must be 64 hex chars (32 bytes)"),
  NEXTAUTH_URL: z.string().url().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  // During the production build, Next.js loads route modules to collect page data
  // even though real env vars (Supabase URL, OAuth secrets, etc.) aren't available
  // until runtime. Skip strict validation in that phase.
  if (
    process.env.NEXT_PHASE === "phase-production-build" ||
    process.env.SKIP_ENV_VALIDATION === "1"
  ) {
    return process.env as unknown as Env;
  }
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Missing/invalid environment variables:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}
