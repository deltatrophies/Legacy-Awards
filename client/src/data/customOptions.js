export const customOptions = {
  tips: [
    { id: "classic", name: "Classic Cup", image: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318424/award-arts/site-assets/images/tip-1646128707c2d2b4.jpg", price: 300 },
    { id: "star", name: "Star Tip", image: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318425/award-arts/site-assets/images/tip2-b1d1ced2b689a028.png", price: 360 },
    { id: "flame", name: "Crystal Flame", image: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318362/award-arts/site-assets/images/crystal-2-bc383d302ff46a57.jpg", price: 520 },
  ],
  bodies: [
    { id: "slim", name: "Slim Gold", image: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318352/award-arts/site-assets/images/body-8ae67dcf51b515b3.jpg", price: 450 },
    { id: "marble", name: "Marble Pillar", image: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318354/award-arts/site-assets/images/body2-ecff1ea8733e544a.png", price: 620 },
    { id: "crystal", name: "Crystal Tower", image: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318362/award-arts/site-assets/images/crystal-c27bd910eedccdcd.jpg", price: 780 },
  ],
  bases: [
    { id: "wood", name: "Wood Base", image: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318350/award-arts/site-assets/images/base-e0ada351902d18e6.jpg", price: 300 },
    { id: "marble", name: "Marble Base", image: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318351/award-arts/site-assets/images/base2-c8432a3f6aaf3c35.png", price: 380 },
    { id: "metal", name: "Metal Base", image: "https://res.cloudinary.com/negr8ym5/image/upload/v1797318332/award-arts/site-assets/images/Metal-Trophies-3-7c95d38d4686c179.jpg", price: 420 },
  ],
  sizes: [{ id: "small", name: "8 inch", multiplier: 1 }, { id: "medium", name: "10 inch", multiplier: 1.25 }, { id: "large", name: "12 inch", multiplier: 1.5 }, { id: "xl", name: "15 inch", multiplier: 1.85 }],
  finishes: [{ id: "gold", name: "Classic Gold", color: "#c9a84c", price: 0 }, { id: "rose", name: "Rose Gold", color: "#c9866a", price: 120 }, { id: "silver", name: "Silver Chrome", color: "#c9ced6", price: 90 }, { id: "black", name: "Matte Black", color: "#28251f", price: 150 }],
};

export const defaultCustomPricing = {
  tip: Object.fromEntries(customOptions.tips.map((item) => [item.id, item.price])),
  body: Object.fromEntries(customOptions.bodies.map((item) => [item.id, item.price])),
  base: Object.fromEntries(customOptions.bases.map((item) => [item.id, item.price])),
  size: Object.fromEntries(customOptions.sizes.map((item) => [item.id, item.multiplier])),
  finish: Object.fromEntries(customOptions.finishes.map((item) => [item.id, item.price])),
  branding: { laser: 120, uv: 180, plate: 220, crystal: 350 },
  packaging: { standard: 0, gift: 180, velvet: 320 },
  delivery: { standard: 0, priority: 120, express: 260 },
  bulkDiscounts: [
    { minQuantity: 500, rate: 20 },
    { minQuantity: 200, rate: 15 },
    { minQuantity: 100, rate: 10 },
    { minQuantity: 50, rate: 8 },
  ],
};

export function mergeCustomPricing(customPricing = {}) {
  return {
    ...defaultCustomPricing,
    ...customPricing,
    tip: { ...defaultCustomPricing.tip, ...(customPricing.tip || {}) },
    body: { ...defaultCustomPricing.body, ...(customPricing.body || {}) },
    base: { ...defaultCustomPricing.base, ...(customPricing.base || {}) },
    size: { ...defaultCustomPricing.size, ...(customPricing.size || {}) },
    finish: { ...defaultCustomPricing.finish, ...(customPricing.finish || {}) },
    branding: { ...defaultCustomPricing.branding, ...(customPricing.branding || {}) },
    packaging: { ...defaultCustomPricing.packaging, ...(customPricing.packaging || {}) },
    delivery: { ...defaultCustomPricing.delivery, ...(customPricing.delivery || {}) },
    bulkDiscounts: customPricing.bulkDiscounts?.length ? customPricing.bulkDiscounts : defaultCustomPricing.bulkDiscounts,
  };
}

export const designPresets = [
  { name: "School Annual Day", tip: "star", body: "slim", base: "wood", finish: "gold", text: "ANNUAL DAY\nEXCELLENCE AWARD", font: "classic" },
  { name: "Corporate Excellence", tip: "flame", body: "crystal", base: "metal", finish: "silver", text: "EXCELLENCE\n2026", font: "modern" },
  { name: "Sports Winner", tip: "classic", body: "marble", base: "marble", finish: "gold", text: "CHAMPION\nFIRST PLACE", font: "bold" },
  { name: "Retirement Appreciation", tip: "flame", body: "crystal", base: "wood", finish: "rose", text: "WITH GRATITUDE\nFOR YEARS OF SERVICE", font: "script" },
  { name: "Employee of the Month", tip: "star", body: "slim", base: "metal", finish: "black", text: "EMPLOYEE\nOF THE MONTH", font: "modern" },
];

export const blankDesign = { tip: "classic", body: "slim", base: "wood", size: "small", finish: "gold", branding: "laser", packaging: "standard", text: "BEST PERFORMER\nYOUR NAME", font: "classic", align: "center", textSize: 16, textColor: "#5c1a1a", textPosition: "base", logoSize: 70, logoX: 50, logoY: 38, quantity: 10, logo: "" };
