export const CATEGORIES: Record<string, { icon: string; color: string }> = {
  餐飲: { icon: "🍜", color: "#f59e0b" },
  交通: { icon: "🚇", color: "#0ea5e9" },
  購物: { icon: "🛍️", color: "#ec4899" },
  娛樂: { icon: "🎮", color: "#8b5cf6" },
  居住: { icon: "🏠", color: "#d97706" },
  醫療: { icon: "💊", color: "#ef4444" },
  教育: { icon: "📚", color: "#14b8a6" },
  收入: { icon: "💰", color: "#12a594" },
  其他: { icon: "📦", color: "#94a3b8" },
};

export function categoryMeta(name: string) {
  return CATEGORIES[name] ?? CATEGORIES["其他"];
}

// 千分位；固定用 en-US 避免伺服器與瀏覽器語系不同造成格式不一致
export const fmt = (n: number) => n.toLocaleString("en-US");
