# WW家庭記帳本

輸入一段文字，由 Gemini AI 拆成記帳資料並存入 MongoDB。Next.js + Tailwind CSS。

## 環境變數（寫在 .env.local，不進版控）

| 名稱 | 用途 |
| :-- | :-- |
| GEMINI_API_KEY | Gemini API 金鑰 |
| MONGODB_URI | MongoDB 連線字串 |
| AUTH_SECRET | 登入 cookie 簽章密鑰，至少 32 字元 |
| INVITE_CODE | 註冊驗證碼 |
| GEMINI_MODEL | 選填，覆蓋預設模型 |

## 啟動

```bash
npm install
npm run dev
```
