import express from "express";
import userRouter from "./users.route";
import vendorRouter from "./vendors.route";
import uploadsRouter from "./uploads.route";
import businessRouter from "./business.route";
import staffRouter from "./staff.route";
import productRouter from "./product.routes";
import userOutletsRoutes from "./user.outlets.route";
import userCategoriesRoutes from "./user.category.route";
import mapsRoutes from "./maps.route";
import verificationRoutes from "./verification.route";
// import outletRatingRoutes from "./outlet.rating.routes";
// import riderRatingRoutes from "./rider.rating.routes";
import contactUsRouter from "./contactus.route";
import waitlistRouter from "./waitlist.route";
import paymentRouter from "./payment.route";
import miscRouter from "./misc.route";
import adminRouter from "./admin.routes";
import driverRouter from "./driver.routes";

const router = express.Router();

router.use("/users", userRouter);
router.use("/vendors", vendorRouter);

router.use("/drivers", driverRouter);
router.use("/uploads", uploadsRouter);
router.use("/business", businessRouter);
router.use("/staff", staffRouter);

router.use("/admins", adminRouter);

router.use("/products", productRouter);
router.use("/outlets", userOutletsRoutes);
router.use("/categories", userCategoriesRoutes);

router.use("/maps", mapsRoutes);
router.use("/verification", verificationRoutes);

router.use("/contact", contactUsRouter);
router.use("/waitlist", waitlistRouter);

router.use("/payments", paymentRouter);

router.use("/misc", miscRouter);

export default router;
