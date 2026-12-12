import { Router } from "express";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import { authenticate, authorize } from "../../common/middleware/auth.js";
import * as controller from "./admin.controller.js";
import { listInbox, markHandled } from "./inbox.controller.js";

export const adminRouter = Router();

adminRouter.use(authenticate, authorize("admin"));
adminRouter.get("/summary", asyncHandler(controller.summary));
adminRouter.get("/inbox", asyncHandler(listInbox));
adminRouter.patch("/inbox/:kind/:id", asyncHandler(markHandled));
