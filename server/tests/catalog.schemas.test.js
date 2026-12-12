import { describe, expect, it } from "vitest";
import { createProductSchema, updateProductSchema } from "../src/modules/products/product.schemas.js";
import { updateCategorySchema } from "../src/modules/categories/category.schemas.js";
import { updateCouponSchema } from "../src/modules/quotes/quote.schemas.js";
import { updateSettingsSchema } from "../src/modules/settings/settings.schemas.js";

describe("catalogue validation after dependency upgrades", () => {
  it("preserves existing product fields when updating only its price", () => {
    expect(updateProductSchema.parse({ price: "250" })).toEqual({ price: 250 });
    expect(updateProductSchema.safeParse({ price: -1 }).success).toBe(false);
  });

  it("keeps creation defaults for new products", () => {
    const product = createProductSchema.parse({
      slug: "star-award", sku: "STAR-01", name: "Star Award", category: "trophies",
      price: 250, description: "A personalised star award.",
    });
    expect(product).toMatchObject({ images: [], minOrder: 1, isActive: true });
  });

  it("does not clear category details or reactivate coupons on partial updates", () => {
    expect(updateCategorySchema.parse({ isActive: false })).toEqual({ isActive: false });
    expect(updateCouponSchema.parse({ value: 15 })).toEqual({ value: 15 });
    expect(updateCouponSchema.safeParse({}).success).toBe(false);
  });

  it("validates and coerces custom pricing records", () => {
    const settings = {
      businessName: "Award Arts", email: "orders@example.com", address: "New Delhi",
      customPricing: { tip: { classic: "300" }, size: { medium: "1.25" } },
    };
    expect(updateSettingsSchema.parse(settings).customPricing).toEqual({
      tip: { classic: 300 }, size: { medium: 1.25 },
    });
    expect(updateSettingsSchema.safeParse({
      ...settings, customPricing: { tip: { classic: -1 } },
    }).success).toBe(false);
  });
});
