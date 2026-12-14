import { z } from "zod";
import { AppError } from "../../common/errors/AppError.js";
import { sendData } from "../../common/utils/response.js";
import { Quote } from "../quotes/quote.model.js";
import { Order } from "../orders/order.model.js";
import { Inquiry } from "../inquiries/inquiry.model.js";

export const inboxQuerySchema = z.object({
  kind: z.enum(["all", "inquiry", "order"]).default("all"),
  status: z.enum(["all", "new", "handled"]).default("all"),
  search: z.string().trim().max(120).default(""),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export const handledSchema = z.object({ handled: z.boolean() }).strict();
const models = { quote: Quote, order: Order, inquiry: Inquiry };

export function inboxProjection(kind) {
  return { $project: {
    _id: 1, reference: 1, createdAt: 1, handledAt: 1,
    kind: { $literal: kind }, handled: { $ifNull: ["$handled", false] },
    customer: kind === "inquiry" ? {
      name: "$name", email: "$email", phone: "$phone", organization: "$organization",
    } : "$customer",
    items: { $ifNull: ["$items", []] }, total: 1, currency: 1,
    message: 1, type: 1, quantity: 1, event: 1, attachment: 1, customerNotes: 1, product: 1,
  } };
}

export async function listInbox(req, res) {
  const parsed = inboxQuerySchema.safeParse(req.query);
  if (!parsed.success) throw new AppError(422, "INVALID_INBOX_FILTER", "Invalid inbox filters");
  const { kind, status, search, page, limit } = parsed.data;
  // A converted historical quote and its order are one request, not two inbox entries.
  const pipeline = [
    { $lookup: { from: Order.collection.name, localField: "_id", foreignField: "quote", as: "existingOrder" } },
    { $match: { "existingOrder.0": { $exists: false } } },
    inboxProjection("quote"),
    { $unionWith: { coll: Order.collection.name, pipeline: [inboxProjection("order")] } },
    { $unionWith: { coll: Inquiry.collection.name, pipeline: [inboxProjection("inquiry")] } },
  ];
  const filter = {};
  if (kind !== "all") filter.kind = kind === "order" ? { $in: ["quote", "order"] } : "inquiry";
  if (status !== "all") filter.handled = status === "handled";
  if (search) {
    const regex = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = ["reference", "customer.name", "customer.email", "customer.phone", "customer.organization", "product.name", "product.modelCode", "product.slug", "product.sku", "items.name", "items.modelCode", "items.sku"]
      .map((field) => ({ [field]: { $regex: regex, $options: "i" } }));
  }
  pipeline.push({ $match: filter }, { $facet: {
    records: [{ $sort: { createdAt: -1, _id: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit }],
    count: [{ $count: "total" }],
  } });
  const [result] = await Quote.aggregate(pipeline);
  return sendData(res, { records: result.records, total: result.count[0]?.total || 0, page, limit });
}

export async function markHandled(req, res) {
  const Model = Object.hasOwn(models, req.params.kind) ? models[req.params.kind] : null;
  if (!Model || !/^[a-f0-9]{24}$/i.test(req.params.id)) throw new AppError(404, "REQUEST_NOT_FOUND", "Request was not found");
  const parsed = handledSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(422, "INVALID_HANDLED_STATUS", "Handled must be true or false");
  const { handled } = parsed.data;
  const record = await Model.findByIdAndUpdate(req.params.id, {
    $set: { handled, handledAt: handled ? new Date() : null, handledBy: handled ? req.auth.userId : null },
  }, { returnDocument: "after", runValidators: true }).select("reference handled handledAt").lean();
  if (!record) throw new AppError(404, "REQUEST_NOT_FOUND", "Request was not found");
  return sendData(res, record);
}
