import { connectDB } from "@/lib/mongodb";
import { analyzeExpenses } from "@/lib/gemini";
import { isDate, todayTaipei } from "@/lib/date";
import { requireUser } from "@/lib/auth";
import { Entry, SHARED_FILTER } from "@/models/Entry";
import { User } from "@/models/User";

const MAX_LENGTH = 2000;

type EntryLike = {
  _id: { toString(): string };
  userId: string;
  analysis: string;
  amount?: number | null;
  currency: string;
  category: string;
  date: string;
  note: string;
};

// 依 userId 查出記帳者姓名
async function userNames(ids: string[]) {
  const users = await User.find({ _id: { $in: [...new Set(ids)] } }, { name: 1 }).lean();
  return new Map(users.map((u) => [u._id.toString(), u.name]));
}

function toJson(d: EntryLike, names: Map<string, string>) {
  return {
    id: d._id.toString(),
    userId: d.userId,
    userName: names.get(d.userId) ?? "已刪除的使用者",
    analysis: d.analysis,
    amount: d.amount ?? null,
    currency: d.currency,
    category: d.category,
    date: d.date,
    note: d.note,
  };
}

// 讀取某一天的記帳：GET /api/entries?date=2026-12-02
export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const date = new URL(request.url).searchParams.get("date");
  if (!isDate(date)) {
    return Response.json({ error: "date 格式需為 YYYY-MM-DD" }, { status: 400 });
  }
  try {
    await connectDB();
    const docs = await Entry.find({ ...SHARED_FILTER, date }).sort({ createdAt: 1 }).lean();
    const names = await userNames(docs.map((d) => d.userId));
    const entries = docs.map((d) => toJson(d as unknown as EntryLike, names));
    const sum = (list: typeof entries) => list.reduce((s, e) => s + (e.amount ?? 0), 0);
    return Response.json({
      date,
      entries,
      expense: sum(entries.filter((e) => e.category !== "收入")),
      income: sum(entries.filter((e) => e.category === "收入")),
    });
  } catch (err) {
    console.error("[entries GET] MongoDB 失敗", err);
    return Response.json({ error: "讀取資料失敗" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  // 先驗證登入，未登入者不會用到 Gemini 額度
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const { userId } = auth;
  let body: { text?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "請求內容不是合法的 JSON" }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return Response.json({ error: "請輸入文字" }, { status: 400 });
  }
  if (text.length > MAX_LENGTH) {
    return Response.json({ error: `文字不可超過 ${MAX_LENGTH} 字` }, { status: 400 });
  }

  let results;
  try {
    results = await analyzeExpenses(text);
  } catch (err) {
    console.error("[entries] Gemini 失敗", err);
    return Response.json({ error: "AI 分析失敗，請稍後再試" }, { status: 502 });
  }

  if (results.length === 0) {
    return Response.json({ error: "沒有從文字中找到記帳內容" }, { status: 422 });
  }

  try {
    await connectDB();
    const today = todayTaipei();
    // 每筆都存原始整段輸入，方便日後追溯是從哪段話拆出來的；日期不合法時一律當作今天
    const docs = await Entry.insertMany(
      results.map((r) => ({ ...r, text, userId, date: isDate(r.date) ? r.date : today }))
    );
    const names = await userNames([userId]);
    return Response.json(
      { entries: docs.map((d) => toJson(d as unknown as EntryLike, names)) },
      { status: 201 }
    );
  } catch (err) {
    console.error("[entries] MongoDB 失敗", err);
    return Response.json({ error: "資料儲存失敗" }, { status: 500 });
  }
}
