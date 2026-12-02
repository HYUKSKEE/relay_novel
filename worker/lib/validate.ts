import type { Context } from "hono";
import type { z } from "zod";
import { ServiceError } from "../services/errors";

function toServiceError(error: z.ZodError) {
  const issue = error.issues[0];
  const isContent = issue?.path.at(-1) === "content";
  return new ServiceError(400, isContent ? "CONTENT_LENGTH" : "VALIDATION", issue?.message ?? "잘못된 요청입니다.");
}

/** JSON 본문을 zod로 검증. 스키마에 없는 키(authorId, depth 등)는 버려진다. */
export async function parseJson<S extends z.ZodType>(c: Context, schema: S): Promise<z.infer<S>> {
  const body = await c.req.json().catch(() => {
    throw new ServiceError(400, "VALIDATION", "JSON 본문이 필요합니다.");
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw toServiceError(parsed.error);
  return parsed.data;
}

export function parseQuery<S extends z.ZodType>(c: Context, schema: S): z.infer<S> {
  const parsed = schema.safeParse(c.req.query());
  if (!parsed.success) throw toServiceError(parsed.error);
  return parsed.data;
}
