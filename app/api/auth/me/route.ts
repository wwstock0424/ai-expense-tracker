import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { getUserId, publicUser, unauthorized } from "@/lib/auth";
import { User } from "@/models/User";

export async function GET() {
  const userId = await getUserId();
  if (!userId || !isValidObjectId(userId)) return unauthorized();
  try {
    await connectDB();
    const user = await User.findById(userId);
    if (!user) return unauthorized();
    return Response.json({ user: publicUser(user) });
  } catch (err) {
    console.error("[me] 失敗", err);
    return Response.json({ error: "讀取使用者失敗" }, { status: 500 });
  }
}
