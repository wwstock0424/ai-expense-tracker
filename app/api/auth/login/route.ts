import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/mongodb";
import { publicUser, startSession } from "@/lib/auth";
import { User } from "@/models/User";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

// 帳號不存在時仍做一次比對，避免從回應時間猜出哪些 Email 有註冊
const DUMMY_HASH = bcrypt.hashSync("dummy-password", 12);

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) ?? {};
  } catch {
    return bad("請求內容不是合法的 JSON");
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) return bad("請輸入 Email 和密碼");

  try {
    await connectDB();
    const user = await User.findOne({ email }).select("+password");
    const ok = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
    if (!user || !ok) return bad("Email 或密碼錯誤", 401);
    await startSession(user._id.toString());
    return Response.json({ user: publicUser(user) });
  } catch (err) {
    console.error("[login] 失敗", err);
    return bad("登入失敗，請稍後再試", 500);
  }
}
