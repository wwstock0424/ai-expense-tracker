import { isValidObjectId } from "mongoose";
import { requireUser } from "@/lib/auth";
import { CATEGORIES } from "@/lib/categories";
import { isDate } from "@/lib/date";
import { Entry } from "@/models/Entry";

const MAX_AMOUNT = 1_000_000_000_000;
const MAX_NOTE = 100;

type Context = { params: Promise<{ id: string }> };

const fail = (error: string, status: number) => Response.json({ error }, { status });

// 確認已登入、這筆記帳存在、而且是本人記的
async function requireOwnEntry(context: Context) {
  const auth = await requireUser();
  if (auth.error) return { error: auth.error };
  const { id } = await context.params;
  if (!isValidObjectId(id)) return { error: fail("找不到這筆記帳", 404) };
  const entry = await Entry.findById(id);
  if (!entry) return { error: fail("找不到這筆記帳", 404) };
  if (entry.userId !== auth.userId) return { error: fail("只能修改或刪除自己的記帳", 403) };
  return { entry };
}

// 修改一筆記帳：PATCH /api/entries/:id  { amount, category, date, note }
export async function PATCH(request: Request, context: Context) {
  try {
    const { entry, error } = await requireOwnEntry(context);
    if (error) return error;

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) ?? {};
    } catch {
      return fail("請求內容不是合法的 JSON", 400);
    }

    const { amount, category, date } = body;
    const note = typeof body.note === "string" ? body.note.trim() : "";
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
      return fail("金額需為大於 0 的數字", 400);
    }
    if (typeof category !== "string" || !Object.hasOwn(CATEGORIES, category)) return fail("類別不正確", 400);
    if (!isDate(date)) return fail("日期格式不正確", 400);
    if (!note || note.length > MAX_NOTE) return fail(`項目名稱需為 1 到 ${MAX_NOTE} 字`, 400);

    // 只開放這四個欄位；原本 AI 的分析句子已不適用，改用新的項目名稱
    entry.set({ amount, category, date, note, analysis: note });
    await entry.save();
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[entries PATCH] 失敗", err);
    return fail("修改失敗", 500);
  }
}

// 刪除一筆記帳：DELETE /api/entries/:id
export async function DELETE(_request: Request, context: Context) {
  try {
    const { entry, error } = await requireOwnEntry(context);
    if (error) return error;
    await entry.deleteOne();
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[entries DELETE] 失敗", err);
    return fail("刪除失敗", 500);
  }
}
