// 只能在伺服器端使用（Route Handler）
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";

const COOKIE = "session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 天

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("缺少環境變數 AUTH_SECRET（至少 32 字元）");
  return new TextEncoder().encode(secret);
}

export async function startSession(userId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secretKey());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, // 網頁的 JavaScript 讀不到
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

// 從 cookie 取得登入者 id；沒登入、被竄改或過期都回 null
export async function getUserId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const key = secretKey();
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

export const unauthorized = () => Response.json({ error: "請先登入" }, { status: 401 });

type Auth = { userId: string; error?: undefined } | { userId?: undefined; error: Response };

// 記帳相關 API 用：cookie 有效「且」使用者仍存在於資料庫才放行
export async function requireUser(): Promise<Auth> {
  const userId = await getUserId();
  if (!userId || !isValidObjectId(userId)) return { error: unauthorized() };
  try {
    await connectDB();
    if (!(await User.exists({ _id: userId }))) return { error: unauthorized() };
  } catch (err) {
    console.error("[auth] 確認使用者失敗", err);
    return { error: Response.json({ error: "確認登入狀態失敗" }, { status: 500 }) };
  }
  return { userId };
}

export function publicUser(u: { _id: { toString(): string }; email: string; name: string; role: string }) {
  return { id: u._id.toString(), email: u.email, name: u.name, role: u.role };
}
