import mongoose from "mongoose";

const inquirySchema = new mongoose.Schema({
  handled: { type: Boolean, default: false, index: true },
  handledAt: Date,
  handledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  reference: { type: String, required: true, unique: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  accessTokenHash: { type: String, required: true, select: false },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  phone: { type: String, trim: true },
  organization: { type: String, required: true, trim: true },
  type: { type: String, required: true, enum: ["bulk", "custom", "pricing", "general"], index: true },
  quantity: { type: Number, min: 1 },
  event: { type: String, trim: true },
  message: { type: String, trim: true },
  product: {
    type: new mongoose.Schema({
      productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
      slug: { type: String, required: true },
      name: { type: String, required: true },
      modelCode: String,
      sku: String,
      category: String,
      image: String,
    }, { _id: false }),
    default: undefined,
  },
  attachment: {
    url: String,
    publicId: String,
    resourceType: String,
  },
  status: { type: String, enum: ["new", "contacted", "qualified", "closed", "spam"], default: "new", index: true },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  assignedAt: Date,
  assigneeViewedAt: Date,
}, { timestamps: true, versionKey: false });

export const Inquiry = mongoose.model("Inquiry", inquirySchema);
