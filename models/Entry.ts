import mongoose, { Schema, type InferSchemaType } from "mongoose";

const EntrySchema = new Schema(
  {
    // 記帳者（User 的 _id 字串），由伺服器從登入 cookie 填入
    userId: { type: String, required: true, index: true, immutable: true, match: /^[a-f0-9]{24}$/ },
    text: { type: String, required: true },
    // Gemini 抽出的結構化記帳資料
    amount: { type: Number, default: null },
    currency: { type: String, default: "TWD" },
    category: { type: String, default: "其他" },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD（台北時區）；沒提到日期則為記帳當天
    note: { type: String, default: "" },
    // Gemini 回傳的可讀分析文字
    analysis: { type: String, required: true },
  },
  { timestamps: true }
);

export type EntryDoc = InferSchemaType<typeof EntrySchema>;
export const Entry =
  (mongoose.models.Entry as mongoose.Model<EntryDoc>) ||
  mongoose.model<EntryDoc>("Entry", EntrySchema);

// 共用帳本：所有登入者看得到全部記帳（沒有記帳者的舊資料不列入）
export const SHARED_FILTER = { userId: { $exists: true } };
