import { z } from "zod";
import { AppError } from "../../common/errors/AppError.js";
import { sendData } from "../../common/utils/response.js";
import { Product } from "../products/product.model.js";
import { User } from "./user.model.js";

export const wishlistSchema = z.object({
  owner: z.string().regex(/^[a-f0-9]{24}$/i),
  saved: z.boolean(),
  ids: z.array(z.string().max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)).min(1).max(1000),
}).strict();

function respond(res, user, owner) {
  if (!user) throw new AppError(404, "USER_NOT_FOUND", "Account unavailable");
  return sendData(res, { owner, ids: user.wishlist || [] });
}

export async function getWishlist(req, res) {
  const user = await User.findById(req.auth.userId).select("wishlist").lean();
  return respond(res, user, req.auth.userId);
}

export async function changeWishlist(req, res) {
  const { owner, saved, ids } = req.body;
  // A retry after session refresh must still belong to the original customer.
  if (owner !== req.auth.userId) throw new AppError(403, "SESSION_CHANGED", "Please reload your wishlist.");
  const change = saved
    ? { $addToSet: { wishlist: { $each: await Product.distinct("slug", { slug: { $in: ids }, isActive: true }) } } }
    : { $pull: { wishlist: { $in: ids } } };
  const user = await User.findByIdAndUpdate(req.auth.userId, change, { returnDocument: "after" }).select("wishlist").lean();
  return respond(res, user, req.auth.userId);
}
