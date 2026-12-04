import { GoogleGenAI, Type } from "@google/genai";
import { todayTaipei, weekdayZh } from "@/lib/date";

export type ExpenseAnalysis = {
  amount: number | null;
  currency: string;
  category: string;
  date: string; // YYYY-MM-DD（台北時區）
  note: string;
  analysis: string;
};

export const MAX_ENTRIES = 20;

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

// 一段文字可含多筆記帳，回傳拆好的陣列（沒有任何記帳內容時為空陣列）
export async function analyzeExpenses(text: string): Promise<ExpenseAnalysis[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("缺少環境變數 GEMINI_API_KEY");

  const ai = new GoogleGenAI({ apiKey });
  const today = todayTaipei();
  const weekday = weekdayZh(today);

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: text,
    config: {
      systemInstruction:
        `你是記帳助手。今天是 ${today}（星期${weekday}，台北時間）。使用者的文字可能包含一筆或多筆記帳（可能用換行、逗號、頓號分隔，或寫在一整段話裡），` +
        `請拆成獨立的每一筆，依文字出現順序放進 entries，最多 ${MAX_ENTRIES} 筆。文字完全沒有記帳內容時回傳空陣列。` +
        `每筆：amount 為數字，沒提到金額就填 null，不要猜。` +
        `currency 預設 TWD。category 從「餐飲、交通、購物、娛樂、居住、醫療、教育、收入、其他」擇一。` +
        `date 一律用 YYYY-MM-DD，「昨天」「上週五」等相對日期依今天換算；這筆沒提到日期就填今天 ${today}（不要沿用其他筆的日期，除非文字明確說明適用全部）。` +
        `note 為簡短備註。analysis 用繁體中文一句話簡短描述這筆內容，直接陳述，` +
        `不要用「我解讀」「我推算」等第一人稱開頭，不要重複金額與幣別（金額已有獨立欄位），只有真的不確定的地方才補充說明。`,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          entries: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                amount: { type: Type.NUMBER, nullable: true },
                currency: { type: Type.STRING },
                category: { type: Type.STRING },
                date: { type: Type.STRING },
                note: { type: Type.STRING },
                analysis: { type: Type.STRING },
              },
              required: ["amount", "currency", "category", "date", "note", "analysis"],
            },
          },
        },
        required: ["entries"],
      },
    },
  });

  if (!response.text) throw new Error("Gemini 沒有回傳內容");
  const parsed = JSON.parse(response.text) as { entries?: ExpenseAnalysis[] };
  return (parsed.entries ?? []).slice(0, MAX_ENTRIES);
}
