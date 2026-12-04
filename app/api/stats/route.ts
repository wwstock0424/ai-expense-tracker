import { connectDB } from "@/lib/mongodb";
import { addMonths, isMonth, isYear } from "@/lib/date";
import { requireUser } from "@/lib/auth";
import { Entry, SHARED_FILTER } from "@/models/Entry";

// 月統計：GET /api/stats?month=2026-12　年統計：GET /api/stats?year=2026
// 加上 &scope=me 只統計登入者自己；不加則是全家合計。不接受指定其他成員
export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  const params = new URL(request.url).searchParams;
  const month = params.get("month");
  const year = params.get("year");
  const onlyMe = params.get("scope") === "me";

  let from: string;
  let to: string; // 不含
  if (isMonth(month)) {
    from = `${month}-01`;
    to = `${addMonths(month, 1)}-01`;
  } else if (isYear(year)) {
    from = `${year}-01-01`;
    to = `${Number(year) + 1}-01-01`;
  } else {
    return Response.json({ error: "請提供 month=YYYY-MM 或 year=YYYY" }, { status: 400 });
  }

  try {
    await connectDB();
    const match = {
      ...SHARED_FILTER,
      ...(onlyMe ? { userId: auth.userId } : {}), // 使用者一律來自登入 cookie
      date: { $gte: from, $lt: to },
      amount: { $ne: null },
    };

    const [byCategory, byMonth, bySource] = await Promise.all([
      Entry.aggregate<{ _id: string; total: number; count: number }>([
        { $match: match },
        { $group: { _id: "$category", total: { $sum: "$amount" }, count: { $sum: 1 } } },
      ]),
      year
        ? Entry.aggregate<{ _id: { m: string; income: boolean }; total: number }>([
            { $match: match },
            {
              $group: {
                _id: { m: { $substrBytes: ["$date", 5, 2] }, income: { $eq: ["$category", "收入"] } },
                total: { $sum: "$amount" },
              },
            },
          ])
        : Promise.resolve([]),
      // 收入只有「收入」一個類別，改依備註（薪水、獎金…）分組才看得出來源
      Entry.aggregate<{ _id: string; total: number; count: number }>([
        { $match: { ...match, category: "收入" } },
        { $group: { _id: "$note", total: { $sum: "$amount" }, count: { $sum: 1 } } },
      ]),
    ]);

    const expenseRows = byCategory.filter((r) => r._id !== "收入");
    const expenseTotal = expenseRows.reduce((s, r) => s + r.total, 0);
    const incomeTotal = byCategory.filter((r) => r._id === "收入").reduce((s, r) => s + r.total, 0);
    const categories = expenseRows
      .map((r) => ({
        category: r._id,
        total: r.total,
        count: r.count,
        ratio: expenseTotal > 0 ? r.total / expenseTotal : 0,
      }))
      .sort((a, b) => b.total - a.total);

    const incomeItems = bySource
      .map((r) => ({
        name: r._id?.trim() || "未註明",
        total: r.total,
        count: r.count,
        ratio: incomeTotal > 0 ? r.total / incomeTotal : 0,
      }))
      .sort((a, b) => b.total - a.total);

    const months = year
      ? Array.from({ length: 12 }, (_, i) => {
          const m = String(i + 1).padStart(2, "0");
          const pick = (income: boolean) =>
            byMonth.find((r) => r._id.m === m && r._id.income === income)?.total ?? 0;
          return { month: i + 1, expense: pick(false), income: pick(true) };
        })
      : undefined;

    return Response.json({ period: month ?? year, expenseTotal, incomeTotal, categories, incomeItems, months });
  } catch (err) {
    console.error("[stats] MongoDB 失敗", err);
    return Response.json({ error: "讀取統計失敗" }, { status: 500 });
  }
}
