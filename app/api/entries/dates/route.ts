import { connectDB } from "@/lib/mongodb";
import { isDate } from "@/lib/date";
import { requireUser } from "@/lib/auth";
import { Entry, SHARED_FILTER } from "@/models/Entry";

// 回傳區間內「有記帳的日期」：GET /api/entries/dates?from=2026-08-01&to=2026-12-09
export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const params = new URL(request.url).searchParams;
  const from = params.get("from");
  const to = params.get("to");
  if (!isDate(from) || !isDate(to)) {
    return Response.json({ error: "from、to 格式需為 YYYY-MM-DD" }, { status: 400 });
  }
  try {
    await connectDB();
    const dates = await Entry.distinct("date", { ...SHARED_FILTER, date: { $gte: from, $lte: to } });
    return Response.json({ dates });
  } catch (err) {
    console.error("[entries/dates] MongoDB 失敗", err);
    return Response.json({ error: "讀取資料失敗" }, { status: 500 });
  }
}
