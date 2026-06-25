import type { Env } from "../env.d";

export function hasR2Storage(env: Env): boolean {
  return env.MEDIA != null;
}
