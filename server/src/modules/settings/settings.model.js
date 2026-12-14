import mongoose from "mongoose";
import { BUSINESS_ADDRESS, BUSINESS_MAP_URL } from "../../../../shared/business/location.js";

const settingsSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: "site" },
  businessName: { type: String, trim: true, maxlength: 120, default: "Award Arts" },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: "orders@awardarts.in" },
  phone: { type: String, trim: true, maxlength: 30, default: "" },
  whatsapp: { type: String, trim: true, maxlength: 15, default: "" },
  address: { type: String, trim: true, maxlength: 500, default: BUSINESS_ADDRESS },
  timings: { type: String, trim: true, maxlength: 160, default: "Mon-Sat, 10:00 AM - 7:00 PM" },
  mapUrl: { type: String, trim: true, maxlength: 1000, default: BUSINESS_MAP_URL },
  instagramUrl: { type: String, trim: true, maxlength: 1000, default: "" },
  facebookUrl: { type: String, trim: true, maxlength: 1000, default: "" },
  customPricing: { type: mongoose.Schema.Types.Mixed, default: undefined },
  salesAssignmentMode: { type: String, enum: ["manual", "round_robin"], default: "manual" },
}, { timestamps: true, versionKey: false });

export const Settings = mongoose.model("Settings", settingsSchema);
