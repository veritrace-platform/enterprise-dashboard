import { describe, expect, it } from "vitest";
import { matchesAlertSearch } from "@/features/alerts/components/search";
import { parseShelfLifeQ10 } from "@/features/products/shelf-life";

describe("parseShelfLifeQ10", () => {
  it.each([
    ["3", 3],
    [" 2,5 ", 2.5],
    ["10", 10],
    ["1.05", 1.05],
  ])("accepts %j", (input, value) => {
    expect(parseShelfLifeQ10(input)).toBe(value);
  });

  it.each(["", "0.5", "10.01", "3.123", "abc", "-2", "1e1"])(
    "refuses %j",
    (input) => {
      expect(parseShelfLifeQ10(input)).toBeNull();
    },
  );
});

describe("matchesAlertSearch", () => {
  const alert = {
    sscc: "089300010000000018",
    lot_number: "MILK-2612",
    product_name: "Fresh Milk 1L",
  };

  it.each(["", "0893 0001", "milk-26", "fresh"])("matches %j", (search) => {
    expect(matchesAlertSearch(alert, search)).toBe(true);
  });

  it("does not match other text", () => {
    expect(matchesAlertSearch(alert, "yogurt")).toBe(false);
  });
});
