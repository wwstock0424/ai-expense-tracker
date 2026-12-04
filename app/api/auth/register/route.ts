import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/mongodb";
import { publicUser, startSession } from "@/lib/auth";
import { User } from "@/models/User";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) ?? {};
  } catch {
    return bad("請求內容不是合法的 JSON");
  }

  // 註冊驗證碼放在環境變數 INVITE_CODE，只在伺服器端比對；沒設定時一律不開放註冊
  const inviteCode = process.env.INVITE_CODE;
  if (!inviteCode) {
    console.error("[register] 缺少環境變數 INVITE_CODE");
    return bad("目前未開放註冊", 503);
  }
  if (body.code !== inviteCode) return bad("驗證碼錯誤", 403);

  // 使用者資料只取這三個欄位；role 不接受前端指定
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("Email 格式不正確");
  if (password.length < 8) return bad("密碼至少 8 個字元");
  // bcrypt 只採用前 72 bytes
  if (Buffer.byteLength(password) > 72) return bad("密碼過長");
  if (!name || name.length > 50) return bad("姓名需為 1 到 50 個字");

  try {
    await connectDB();
    await User.init(); // 確保 email 唯一索引已建立
    const user = await User.create({
      email,
      name,
      password: await bcrypt.hash(password, 12),
      role: "user",
    });
    await startSession(user._id.toString());
    return Response.json({ user: publicUser(user) }, { status: 201 });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return bad("這個 Email 已經註冊過", 409);
    console.error("[register] 失敗", err);
    return bad("註冊失敗，請稍後再試", 500);
  }
}
