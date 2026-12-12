import { eq, and } from "drizzle-orm";
import { getDb } from "./index";
import { categories } from "./schema";

try {
  process.loadEnvFile?.(".env.local");
} catch {
  // .env.local opcional si las variables ya están en el entorno
}

const DEFAULT_CATEGORIES: Array<{
  name: string;
  type: "income" | "expense";
  icon: string;
  color: string;
  sortOrder: number;
}> = [
  // Gastos
  { name: "Comida", type: "expense", icon: "utensils", color: "#f97316", sortOrder: 1 },
  { name: "Supermercado", type: "expense", icon: "shopping-cart", color: "#eab308", sortOrder: 2 },
  { name: "Transporte", type: "expense", icon: "car", color: "#3b82f6", sortOrder: 3 },
  { name: "Servicios", type: "expense", icon: "zap", color: "#06b6d4", sortOrder: 4 },
  { name: "Suscripciones", type: "expense", icon: "repeat", color: "#8b5cf6", sortOrder: 5 },
  { name: "Salud", type: "expense", icon: "heart-pulse", color: "#ef4444", sortOrder: 6 },
  { name: "Entretenimiento", type: "expense", icon: "film", color: "#ec4899", sortOrder: 7 },
  { name: "Ropa", type: "expense", icon: "shirt", color: "#14b8a6", sortOrder: 8 },
  { name: "Hogar", type: "expense", icon: "home", color: "#6366f1", sortOrder: 9 },
  { name: "Otros gastos", type: "expense", icon: "ellipsis", color: "#71717a", sortOrder: 10 },
  // Ingresos
  { name: "Nómina", type: "income", icon: "briefcase", color: "#10b981", sortOrder: 1 },
  { name: "Freelance", type: "income", icon: "laptop", color: "#22c55e", sortOrder: 2 },
  { name: "Intereses", type: "income", icon: "trending-up", color: "#06b6d4", sortOrder: 3 },
  { name: "Reembolsos", type: "income", icon: "rotate-ccw", color: "#3b82f6", sortOrder: 4 },
  { name: "Otros ingresos", type: "income", icon: "plus-circle", color: "#84cc16", sortOrder: 5 },
];

export async function seedCategories() {
  const db = getDb();
  let inserted = 0;

  for (const cat of DEFAULT_CATEGORIES) {
    const existing = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.name, cat.name), eq(categories.type, cat.type)))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(categories).values(cat);
      inserted++;
    }
  }

  return { total: DEFAULT_CATEGORIES.length, inserted };
}

if (require.main === module) {
  seedCategories()
    .then((res) => {
      console.log(`Seed completado: ${res.inserted} categorías nuevas de ${res.total}.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Error ejecutando seed:", err);
      process.exit(1);
    });
}
