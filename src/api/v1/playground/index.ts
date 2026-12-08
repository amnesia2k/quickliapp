import axios from "axios";
import emailEmitter, { EmailEvents } from "../events/email/email.event";
import Outlet from "../models/Outlet.model";
import OtpService from "../services/otp/otp.service";
import TermiService from "../services/termii/termii.service";
import { writeFile } from "fs/promises";
import DriverLocationService from "../services/drivers/drivers.location.service";
import { DriverLocation } from "../models/DriverLocation.model";
import Driver from "../models/Driver.model";
import FcmService from "../services/fcm/fcm.service";
import Vendor from "../models/Vendor.model";
import Order from "../models/Order.model";
import OutletService from "../services/outlets/outlets.service";
import OrderService from "../services/order/order.service";
import ENV from "../constants/env.constant";
import { normalizeBaseUrl } from "../utils/url";
import User from "../models/User.model";
import {
  extractNames,
  formatPhoneNumber,
  generateReferralCode,
} from "../utils";
import EstimateService from "../services/estimate/estimate.service";
import GoogleMapsService from "../services/googlemaps/googlemaps.service";
import MapsService from "../services/maps/maps.service";
import logger from "../utils/logger/logger.util";
import { TravelMode } from "../services/googlemaps/googlemaps.dtos";
import mongoose from "mongoose";
import WhatsappService from "../services/whatsapp/whatsapp.service";
import Business from "../models/Business.model";
import outletsService from "../services/outlets/outlets.service";
import { defaultOpeningHours } from "../constants/bussiness.constant";
import Product from "../models/Product.model";
import Category from "../models/Category.model";
import Checkout from "../models/Checkout.model";
import VendorTransaction from "../models/VendorTransaction.model";
import PlatformTransaction from "../models/PlatformTransactions.model";
import cartService from "../services/cart/cart.service";
import AdminUsersService from "../services/admin/users/admin.users.service";
import { readFileSync } from "fs";
import path from "path";

const migrateOutletLocation = async () => {
  await Outlet.updateMany(
    { "location.lat": { $exists: true }, "location.lng": { $exists: true } },
    [
      {
        $set: {
          geoLocation: {
            type: "Point",
            coordinates: ["$location.lng", "$location.lat"],
          },
        },
      },
    ],
  );
};

const testSms = async () => {
  console.log(
    await OtpService.sendPhoneOtp({
      phone: "+2348138185912",
      message: "Hello, here is your code from Quickli App",
      code: "",
      channel: "sms",
    }),
  );
};

const testEmails = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: "uxrobec@gmail.com",
    from: "no-reply@quickliapp.com",
    subject: "Verify Your Email Address",
    template: "email_verification", // corresponds to email_verification.html
    context: {
      name: "Rokeeb",
      code: 123456,
      verificationLink: "https://yourdomain.com/verify?token=exampletoken", // replace with actual link/token
    },
  });
};

const downloadBase64 = async () => {
  // Download the image and convert it to base64
  const imageUrl =
    "https://quickliapp-main.s3.eu-north-1.amazonaws.com/uploads/68e7c7a35ccea95f0fe6ebf5.png";
  const res = await axios.get(imageUrl, { responseType: "arraybuffer" });
  const base64 = Buffer.from(res.data, "binary").toString("base64");
  console.log(base64);
  const mimeType = "image/png";
  const imgSrc = `data:${mimeType};base64,${base64}`;
  await writeFile("base64signature.txt", imgSrc, "utf-8");
};

const simulateRiderSearch = async () => {
  const indexes = await DriverLocation.collection.getIndexes();
  console.log(indexes);

  const pickup = {
    lat: 6.5645050928106565, //6.506085332338324,
    lng: 3.298760167869799, //3.3534362292381865,
  };

  const driverLocations = await DriverLocationService.findNearbyDrivers(
    pickup.lat,
    pickup.lng,
    10,
    15,
    // [
    //   new mongoose.Types.ObjectId("6910b052f9af4b979f111947"),
    //   new mongoose.Types.ObjectId("69124a3cf9af4b979f121fb5"),
    // ],
  );

  logger.info("driverLocations", driverLocations);
};

// Run this once to fix existing data
const migrateDriverLocations = async () => {
  try {
    const result = await DriverLocation.updateMany(
      { driverId: { $type: "string" } }, // Find documents where driverId is a string
      [
        {
          $set: {
            driverId: { $toObjectId: "$driverId" },
          },
        },
      ],
    );

    console.log(`Migrated ${result.modifiedCount} driver locations`);
  } catch (error) {
    console.error("Migration failed:", error);
  }
};

const notifyTest = async () => {
  const data = await OutletService.notifyBusiness("68f07276ebea636f1bdeebf9", {
    notification: {
      title: "New Order Received",
      body: `You have received a new order. Please review the order details and get ready to fulfill it promptly.`,
    },
    data: {
      event: "order/update",
      data: JSON.stringify({
        _id: "693343de41ace81942b33385",
        orderId: "ORDER176496763690644183862",
        userId: "6883c141e46996cd2753d8ec",
        customer: {
          name: "John Daniels",
          phoneNumber: "+2349025649213",
        },
        businessId: "68f07276ebea636f1bdeebf5",
        outletId: "68f07276ebea636f1bdeebf9",
        deliveryType: "delivery",
        payment: {
          status: "successful",
          channel: "card",
          method: "online",
          amount: 7000,
          currency: "NGN",
        },
        transactionId: "693344d541ace81942b34325",
        pickup: {
          lat: 9.0765613,
          lng: 7.3913807999999985,
          address:
            "17 M.N. Shuaib Naibi St, Jabi, Abuja 900108, Federal Capital Territory, Nigeria",
          city: "Gwarinpa",
          state: "Federal Capital Territory",
          country: "Nigeria",
        },
        dropoff: {
          lat: 6.565535499999999,
          lng: 3.2989012,
          address: "12 St Augustine St, Ejigbo, Lagos 102214, Lagos, Nigeria",
          city: "Idimu/Isheri Olofin",
          state: "Lagos",
          country: "Nigeria",
        },
        status: "awaiting",
        items: [
          {
            productId: "68f35e7a721f2753ce2fb3b7",
            name: "Grilled Chicken Deluxe",
            categoryId: "68f35d71721f2753ce2fb28d",
            price: 7000,
            currency: "NGN",
            discount: 0,
            productType: "fixed",
            quantity: 1,
            subtotal: 7000,
            variants: [],
            options: [],
          },
        ],
        total: 7000,
        isDeleted: false,
        createdAt: "2025-12-05T20:43:10.224Z",
        updatedAt: "2025-12-05T20:43:10.224Z",
        __v: 0,
        deliveryCode: "596983",
        timeline: [
          {
            status: "awaiting",
            timestamp: "2025-12-05T20:47:17.875Z",
            _id: "693344d541ace81942b343f7",
          },
        ],
      }),
    },
  });

  console.log(data);
};

const staffDashboardBaseUrl = normalizeBaseUrl(ENV.STAFF_DASHBOARD_URL);

const vendorDashboardBaseUrl = normalizeBaseUrl(ENV.BUSINESS_DASHBOARD_URL);

const defaultRecipient = "tilewaolatoye17@gmail.com";

const sendAdminInviteEmail = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Admin Invitation",
    template: "admin_invite",
    context: {
      fullname: "Quickli Admin",
      role: "super-admin",
      email: defaultRecipient,
      password: "TempPass123",
    },
  });
};

const sendStaffInviteEmail = async () => {
  const tempPassword = Math.random().toString(36).slice(-8);
  const loginLink = `${staffDashboardBaseUrl}/login`;

  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "You've been invited to manage a business on Quickli",
    template: "vendor_staff_invite",
    context: {
      staffName: "Olatilewa",
      businessName: "Quickli",
      loginLink,
      staffEmail: defaultRecipient,
      tempPassword,
    },
  });
};

const sendEmailVerification = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Your Quickli verification code",
    template: "email_verification",
    context: {
      firstName: "Tilewa",
      otp: "123456",
    },
  });
};

const sendPasswordReset = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Reset your Quickli password",
    template: "resetpw_mail",
    context: {
      firstName: "Tilewa",
      otp: "987654",
    },
  });
};

const sendWelcomeVendor = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Welcome to Quickli Vendor",
    template: "welcome_vendor",
    context: {
      vendorName: "Olatilewa Stores",
    },
  });
};

const sendWelcomeUser = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Welcome to Quickli",
    template: "welcome_user",
    context: {
      firstName: "Tilewa",
    },
  });
};

const sendWelcomeRider = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Welcome to Quickli Riders",
    template: "welcome_rider",
    context: {
      riderName: "Tilewa Rider",
    },
  });
};

const sendWelcomeMailGeneric = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Welcome to Quickli App",
    template: "welcome_mail",
    context: {
      firstname: "Tilewa",
    },
  });
};

const sendVendorNewOrder = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "New order alert",
    template: "vendor_new_order",
    context: {
      vendorName: "Olatilewa Stores",
      customerName: "John Doe",
      orderNumber: "ORDER12345",
      customerAddress: "123 Lagos Street",
      amount: "₦7,000",
    },
  });
};

const sendVendorVerificationApproved = async () => {
  const loginLink = `${vendorDashboardBaseUrl}/login`;

  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Vendor verification approved",
    template: "vendor_verification_approved",
    context: {
      vendorName: "Olatilewa Stores",
      businessName: "Olatilewa Stores",
      loginLink,
    },
  });
};

const sendDriverVerificationApproved = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Your Quickli driver verification is complete",
    template: "driver_verification_approved",
    context: {
      driverName: "Tilewa Rider",
    },
  });
};

const sendVendorVerificationRejected = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Vendor verification update",
    template: "vendor_verification_rejected",
    context: {
      vendorName: "Olatilewa Stores",
    },
  });
};

const sendDownloadUpdate = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Emergency app update",
    template: "download_update",
    context: {
      firstname: "Tilewa",
    },
  });
};

const sendEstateRestrictionNotice = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Evening delivery notice",
    template: "estate_restriction_notice",
    context: {
      firstName: "Tilewa",
    },
  });
};

const sendResetLinkTemplate = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Reset password link",
    template: "index",
    context: {
      EMAIL: defaultRecipient,
      LINK: "https://app.quickliapp.com/reset?token=example",
    },
  });
};

const sendDeleteUserTemplate = async () => {
  emailEmitter.emit(EmailEvents.SEND_DYNAMIC_EMAIL, {
    to: defaultRecipient,
    subject: "Account deleted",
    template: "delete_user",
    context: {
      fullName: "Tilewa User",
      site_name: "Quickli",
    },
  });
};

const migrateUserPhoneNumbers = async () => {
  const users = await Driver.find({})
    .sort({ createdAt: -1 })
    .select("phone fcmToken");
  let updated = 0;
  for (const user of users) {
    const oldPhone = user.phone;
    if (!oldPhone) continue;
    const newPhone = formatPhoneNumber(oldPhone, false, true, "234");
    if (oldPhone !== newPhone && newPhone) {
      user.phone = newPhone;

      try {
        await user.save();
      } catch (e) {
        const fUser = await User.findOne({ phone: newPhone });
        console.log({ user });
        console.log({ fUser });
        // if (fUser?.fcmToken) {
        //   await user?.deleteOne();
        // } else {
        //   await fUser?.deleteOne();
        // }

        console.log(e);
      }

      updated++;
      console.log(`Migrated user ${user._id}: ${oldPhone} => ${newPhone}`);
    }
  }
  console.log(`Phone migration complete. ${updated} users updated.`);
};

const recreateOutletInfo = async () => {
  const business = (await Business.findById("6970af7ba5c0abf17a93a640"))!;

  if (!business) {
    console.log("Business Not found!");
    return;
  }

  const outlet = await Outlet.findOne({ businessId: business._id });
  if (outlet) {
    console.log("Outlet Exists!!!");
    return;
  }

  const { name, email, phone, location } = business;

  console.log(
    await outletsService.createOutlet(business._id, {
      // _id:
      name: `${name.trim()} HQ`,
      email,
      phone,
      location,
      isHq: true,
      openingHours: defaultOpeningHours,
    }),
  );
  console.log("Done!");
};

const migrateMoreInfoNOTUsable = async () => {
  const business = (await Business.findById("6970af7ba5c0abf17a93a640"))!;

  if (!business) {
    console.log("Business Not found!");
    return;
  }

  const outlet = await Outlet.findOne({ businessId: business._id });
  if (outlet) {
    console.log(
      await Product.updateMany(
        {
          businessId: business._id,
          outletId: outlet._id,
        },
        {
          outletId: new mongoose.Types.ObjectId("6970af7ca5c0abf17a93a645"),
        },
        {
          new: true,
        },
      ),
    );

    console.log(
      await Category.updateMany(
        {
          // businessId: business._id,
          outletId: outlet._id,
        },
        {
          outletId: new mongoose.Types.ObjectId("6970af7ca5c0abf17a93a645"),
        },
      ),
    );

    console.log(
      outlet.updateOne(
        {
          _id: new mongoose.Types.ObjectId("6970af7ca5c0abf17a93a645"),
        },
        {
          new: true,
        },
      ),
    );

    return;
  }
};

const migrateVatOnCommission = async () => {
  const checkouts = await Checkout.find({
    "estimate.payoutEstimate.vendors.vatOnCommission": { $exists: true },
    status: "completed",
  });

  console.log("FOUND", checkouts.length, "checkouts");
  await Promise.all(
    checkouts.map(async (checkout) => {
      const order = (await Order.findById(checkout.orderIds?.[0]))!;
      if (!order.meta.payoutSummary.vendor.vatOnCommission) {
        const vatOnCommission =
          checkout.estimate.payoutEstimate.vendors[0].vatOnCommission;

        console.log("FOUND ORDER", order.meta.payoutSummary.vendor, {
          vatOnCommission,
        });
        await order.updateOne({
          $set: {
            "meta.payoutSummary.vendor.vatOnCommission": vatOnCommission,
          },
        });

        const vTrans = await VendorTransaction.findOne({
          orderId: order._id,
        });

        if (vTrans) {
          console.log("FOUND vTRANS!", vTrans);
          await vTrans.updateOne({
            vatOnCommission,
          });

          const pTrans = await PlatformTransaction.findOne({
            userTransactionType: "vendor_commission",
            transactionId: vTrans._id,
          });

          if (pTrans) {
            console.log("FOUND pTRANS!", pTrans);

            await pTrans.updateOne({
              vatOnCommission,
            });
          }
        }
        // return Promise.resolve(true);
      }

      console.log("skipped checkout", checkout._id);
    }),
  );

  console.log("MIGRATION DONE____");
};

const timeIt = async (func: () => any) => {
  const start = Date.now();
  const result = await func();
  const end = Date.now();
  console.log(`Time taken: ${end - start}ms`);
  return result;
};

const enableInfluencersFromCSV = async () => {
  const csvPath = path.resolve(__dirname, "CREATOR UNIQUE CODE(Sheet1).csv");
  const csvContent = readFileSync(csvPath, "utf-8");
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Skip header rows (line 0 = title, line 1 = column headers)
  const dataLines = lines.slice(2);

  console.log(`\n🚀 Processing ${dataLines.length} influencers...\n`);

  for (const line of dataLines) {
    const parts = line.split(",");
    const name = parts[1]?.trim();
    const rawPhone = parts[2]?.trim();
    const uniqueCode = parts[3]?.trim();
    const status = parts[4]?.trim();

    if (!rawPhone || !uniqueCode) {
      console.log(`⚠️  Skipping row (missing data): ${line}`);
      continue;
    }

    if (status?.toLowerCase().includes("enabled")) {
      console.log(`⚠️  Skipping row (already enabled): ${line}`);
      continue;
    }

    // Format phone: 0xxx -> 234xxx
    const phone = formatPhoneNumber(rawPhone, false, true, "234");

    // Find user by phone
    const user = await User.findOne({ phone }).select(
      "_id fullname phone referralCode influencerMode",
    );

    if (!user) {
      console.log(`❌ User not found: ${name} (${rawPhone} -> ${phone})`);
      continue;
    }

    console.log(`✅ Found user: ${user.fullname || name} (${phone})`);

    // Enable influencer mode
    try {
      await AdminUsersService.toggleInfluencerMode(user._id.toString(), true);
      console.log(`   ✔ Influencer mode enabled`);
    } catch (err: any) {
      console.log(`   ✖ Failed to enable influencer mode: ${err.message}`);
    }

    // Customize referral code
    try {
      await AdminUsersService.customizeReferralCode(
        user._id.toString(),
        uniqueCode,
      );
      console.log(`   ✔ Referral code set to: ${uniqueCode.toLowerCase()}`);
    } catch (err: any) {
      console.log(
        `   ✖ Failed to set referral code "${uniqueCode}": ${err.message}`,
      );
    }

    console.log("");
  }

  console.log("\n🏁 Influencer migration complete.\n");
};

const main = async () => {
  console.log("Playground started...");

  await enableInfluencersFromCSV();

  // console.log(generateReferralCode());

  // let count = 0;
  // while (count < 20) {
  //   console.log(await timeIt(() => OrderService.generateOrderId()));
  //   // console.log(await timeIt(() => OrderService.generateOrderId2()));
  //   console.log(
  //     await timeIt(() =>
  //       cartService.getAllCartsWithOrderId([
  //         {
  //           prod: "691438519205775557000001",
  //           qty: 1,
  //         },
  //       ]),
  //     ),
  //   );

  //   count++;
  // }

  // console.log("Playground finished.");

  // await migrateVatOnCommission();
  // await migrateMoreInfo();

  // console.log(await WhatsappService.sendOtp("2348122869845", "902931"));
  // simulateRiderSearch();

  // const pickup = {
  //   address: "16 Akerele St, Surulere, Lagos 100001, Lagos, Nigeria",
  //   city: "Shitta/Ogunlana Drive",
  //   state: "Lagos",
  //   country: "Nigeria",
  //   lat: 6.505642399999999,
  //   lng: 3.3534721,
  // };

  // const pickup = {
  //   lat: 6.6447671999999995,
  //   lng: 3.3259754999999998,
  //   address: "34 Olufemi Ajayi St, Ifako-Ijaiye, Lagos 101232, Lagos, Nigeria",
  //   city: "Lagos",
  //   state: "Lagos",
  //   country: "Nigeria",
  //   placeId: "ChIJwyre_U6ROxARBrMC47xNs_Y",
  // };

  // const pickup = {
  //   lat: 6.5923551,
  //   lng: 3.3389442,
  //   address: "22 Simbiat Abiola Way, Ikeja, Lagos 101233, Lagos, Nigeria",
  //   city: "Anifowoshe/Ikeja",
  //   state: "Lagos",
  //   country: "Nigeria",
  //   placeId: "ChIJr9_IHXyTOxARALoHLjxktP8",
  // };

  // const dropoff = {
  //   lat: 6.563688481287096,
  //   lng: 3.2984019743166435,
  //   address: "13 St Augustine St, Ejigbo, Lagos 102214, Lagos, Nigeria",
  //   city: "Idimu/Isheri Olofin",
  //   state: "Lagos",
  //   country: "Nigeria",
  // };

  // const travelMode: TravelMode = "TWO_WHEELER";

  // const matrix = await MapsService.computeRouteMatrix({
  //   origins: [
  //     {
  //       waypoint: {
  //         location: {
  //           latLng: {
  //             latitude: pickup.lat,
  //             longitude: pickup.lng,
  //           },
  //         },
  //       },
  //       //   "routeModifiers": { "avoid_ferries": true}
  //     },
  //     // {
  //     //   "waypoint": {
  //     //     "location": {
  //     //       "latLng": {
  //     //         "latitude": {{$randomLatitude}},
  //     //         "longitude": {{$randomLongitude}}
  //     //       }
  //     //     }
  //     //   },
  //     //   "routeModifiers": { "avoid_ferries": true}
  //     // }
  //   ],
  //   destinations: [
  //     {
  //       waypoint: {
  //         location: {
  //           latLng: {
  //             latitude: dropoff.lat,
  //             longitude: dropoff.lng,
  //           },
  //         },
  //       },
  //     },
  //     // {
  //     //   "waypoint": {
  //     //     "location": {
  //     //       "latLng": {
  //     //         "latitude": {{$randomLatitude}},
  //     //         "longitude": {{$randomLongitude}}
  //     //       }
  //     //     }
  //     //   }
  //     // }
  //   ],
  //   travelMode,
  //   // routingPreference: "TRAFFIC_AWARE",
  //   // "departureTime": string,
  //   // "arrivalTime": string,
  //   // "languageCode": string,
  //   // "regionCode": string,
  //   // "units": enum (Units),
  //   // "extraComputations": [
  //   //   enum (ExtraComputation)
  //   // ],
  //   // "trafficModel": enum (TrafficModel),
  //   // "transitPreferences": {
  //   //   object (TransitPreferences)
  //   // }
  // });

  // const distanceHaversine1 = EstimateService.calculateDistanceKm(
  //   pickup,
  //   dropoff,
  // );

  // const distanceHaversine2 = EstimateService.calculateDistanceKm2(
  //   pickup,
  //   dropoff,
  // );

  // const distanceHaversine3 = EstimateService.calculateDistanceKm3(
  //   pickup,
  //   dropoff,
  //   travelMode,
  // );

  // const vehicleDataPickup = await EstimateService.getVehicleData(pickup);
  // const vehicleDataDropOff = await EstimateService.getVehicleData(dropoff);

  // logger.warn({
  //   travelMode,
  //   // matrix,
  //   distanceHaversine1,
  //   distanceHaversine2,
  //   distanceHaversine3,
  //   vehicleDataPickup,
  //   vehicleDataDropOff,
  // });

  // migrateUserPhoneNumbers();
  // console.log(extractNames("John Daniels "));

  // testSms();
  // await downloadBase64();

  // testEmails();

  // await sendAdminInviteEmail();
  // await sendStaffInviteEmail();
  // await sendEmailVerification();
  // await sendPasswordReset();
  // await sendWelcomeVendor();
  // await sendWelcomeUser();
  // await sendWelcomeRider();
  // await sendWelcomeMailGeneric();
  // await sendVendorNewOrder();
  // await sendVendorVerificationApproved();
  // await sendVendorVerificationRejected();
  // await sendDownloadUpdate();
  // await sendEstateRestrictionNotice();
  // await sendResetLinkTemplate();
  // await sendDeleteUserTemplate();
  // await sendDriverVerificationApproved();

  // await migrateOutletLocation();

  // await migrateDriverLocations();

  // await simulateRiderSearch();

  // await testVendorStaffInviteEmail();

  // const driver = await Vendor.findById("68f0719d75e073a6400d7d09");
  // const order = await Order.findOne({});

  // console.log({ driver });
  // if (!driver) return;
  // const data = {
  //   event: "order/update",
  //   data: JSON.stringify(order),
  // };
  // console.log(
  //   await FcmService.send({
  //     token: driver!.fcmToken!,
  //     notification: {
  //       title: "New Order",
  //       body: `You have a new order!!!`,
  //     },
  //     data,
  //   }),
  // );

  // const outlet = await OutletService.getOutletExpanedInfo('68f07276ebea636f1bdeebf9')
  // console.log(outlet)

  // setTimeout(() => {
  //   setInterval(async () => {
  //     console.log("interval");
  //     await notifyTest();
  //   }, 10000);
  // }, 15000);

  // console.log(await OrderService.getOrders({ limit: 2, page: 1 }));
};

export default main;
