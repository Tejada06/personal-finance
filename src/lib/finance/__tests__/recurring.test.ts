import { describe, expect, it } from "vitest";
import { advanceDueDate, computePendingOccurrences } from "../recurring";

describe("recurring", () => {
  it("avanza correctamente en las 4 frecuencias", () => {
    expect(advanceDueDate("2026-03-01", "weekly")).toBe("2026-03-08");
    expect(advanceDueDate("2026-03-01", "biweekly")).toBe("2026-03-15");
    expect(advanceDueDate("2026-01-31", "monthly", 31)).toBe("2026-02-28");
    // Preserva dayOfMonth=31 al pasar de febrero a marzo
    expect(advanceDueDate("2026-02-28", "monthly", 31)).toBe("2026-03-31");
    expect(advanceDueDate("2024-02-29", "yearly", 29)).toBe("2025-02-28");
  });

  it("calcula ocurrencias pendientes y es idempotente al volver a evaluarse", () => {
    const template = {
      id: "tpl-1",
      nextDueDate: "2026-03-01",
      frequency: "monthly" as const,
      dayOfMonth: 1,
    };

    const firstRun = computePendingOccurrences(template, "2026-03-10");
    expect(firstRun.dueDates).toEqual(["2026-03-01"]);
    expect(firstRun.nextDueDate).toBe("2026-04-01");

    const secondRunSameDay = computePendingOccurrences(
      { ...template, nextDueDate: firstRun.nextDueDate },
      "2026-03-10"
    );
    expect(secondRunSameDay.dueDates).toEqual([]);
    expect(secondRunSameDay.nextDueDate).toBe("2026-04-01");
  });
});
