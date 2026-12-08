import Driver from "../../models/Driver.model";
import User, { IUser } from "../../models/User.model";
import { CustomError } from "../../utils";
import FcmService from "../fcm/fcm.service";

class DriverCallsServiceImpl {
  async startCall(user: IUser, recieverId: string) {
    const reciever = await User.findById(recieverId);

    if (!reciever) {
      throw new CustomError("User not found", 404);
    }

    if (reciever?.onCall) {
      throw new CustomError("Line Busy", 406);
    }

    const callID = [recieverId, user._id.toString()].join("-");

    const token = reciever?.fcmToken;

    if (!token) {
      throw new CustomError("Unable to place calls at the moment!", 400);
    }

    if (token) {
      await FcmService.send({
        token,
        // notification: {
        //   title: "Incomming Call",
        //   body: ``,
        // },
        data: {
          event: "call/incomming",
          data: JSON.stringify({
            callID,
            sender: {
              id: user._id.toString(),
              fullname: user.fullname,
              profilePicture: user.profilePicture,
            },
          }),
        },

        android: {
          priority: "high",
        },

        // apns: {
        //   headers: {
        //     "apns-priority": "5",
        //   },
        //   payload: {
        //     aps: {
        //       "content-available": 1,
        //     },
        //   },
        // },

        apns: {
          headers: {
            "apns-priority": "10",
            "apns-push-type": "alert",
          },
          payload: {
            aps: {
              sound: "default",
              badge: 1,
            },
          },
        },
      });
    }

    // const update = await User.findByIdAndUpdate(
    //   user._id,
    //   {
    //     onCall: true,
    //   },
    // );

    // reciever.updateOne({
    //   onCall: true,
    // });

    // trigger websocket

    return {
      callID,
      reciever: {
        id: reciever._id.toString(),
        fullname: reciever.fullname,
        profilePicture: reciever.profilePicture,
      },
    };
  }

  async acceptCall(user: IUser, senderId: string) {
    const sender = await User.findById(senderId);

    if (!sender) {
      throw new CustomError("User not found", 404);
    }

    await Driver.findByIdAndUpdate(user._id, {
      onCall: true,
    });

    await sender.updateOne({
      onCall: true,
    });

    // trigger websocket

    return {
      message: "Call Accepted",
    };
  }

  async endCall(user: IUser, callID: string) {
    const [userId, driverId] = callID.split("-");

    if (!userId || !driverId) {
      throw new CustomError("Invalid call ID", 400);
    }

    const reciever = await User.findById(userId);

    if (!reciever) {
      throw new CustomError("User not found", 404);
    }

    if (user.onCall) {
      await Driver.findByIdAndUpdate(driverId, {
        onCall: false,
      });
    }

    if (reciever?.onCall) {
      await User.findByIdAndUpdate(userId, {
        onCall: false,
      });
    }

    if (reciever?.fcmToken) {
      await FcmService.send({
        token: reciever.fcmToken,
        // notification: {
        //   title: "Incomming Call",
        //   body: ``,
        // },
        data: {
          event: "call/ended",
          data: JSON.stringify({
            callID,
          }),
        },

        android: {
          priority: "high",
        },

        // apns: {
        //   headers: {
        //     "apns-priority": "5",
        //   },
        //   payload: {
        //     aps: {
        //       "content-available": 1,
        //     },
        //   },
        // },

        apns: {
          headers: {
            "apns-priority": "10",
            "apns-push-type": "alert",
          },
          payload: {
            aps: {
              sound: "default",
              badge: 1,
            },
          },
        },
      });
    }

    return {
      message: "Call Ended Successfully!",
    };
  }
}

const DriverCallsService = new DriverCallsServiceImpl();
export default DriverCallsService;
