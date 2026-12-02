import { env } from "cloudflare:workers";
import { createDb } from "../worker/db/client";
import { user } from "../worker/db/schema";

export const db = createDb(env.DB);

/** n글자짜리 본문 (공백 포함) */
export function text(n: number, ch = "가"): string {
  const unit = `${ch.repeat(9)} `;
  return unit.repeat(Math.ceil(n / unit.length)).slice(0, n).replace(/ $/, ch);
}

export const VALID = text(1500);

let seq = 0;
export async function makeUser(nickname?: string) {
  const id = crypto.randomUUID();
  seq++;
  const nick = nickname ?? `작가${seq}_${id.slice(0, 4)}`;
  await db.insert(user).values({ id, name: nick, email: `${id}@test.com`, nickname: nick });
  return id;
}
