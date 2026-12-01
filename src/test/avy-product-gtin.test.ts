import { describe, expect, it } from "vitest";
import { isValidGtin } from "../features/avyStudio/productGtin";

describe("product passport GTIN", () => {
  it.each(["96385074", "036000291452", "4006381333931", "04006381333931"])(
    "checks the length and final digit of %s",
    (value) => {
      expect(isValidGtin(value)).toBe(true);
      const wrongDigit = (Number(value[value.length - 1]) + 1) % 10;
      expect(isValidGtin(value.slice(0, -1) + wrongDigit)).toBe(false);
    },
  );

  it.each(["", "123456789", "12345678901", "123456789012345", "1e345674", "12 45678"])(
    "rejects malformed input %j",
    (value) => expect(isValidGtin(value)).toBe(false),
  );
});
