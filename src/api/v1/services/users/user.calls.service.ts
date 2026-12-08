import Driver from "../../models/Driver.model";
import User, { IUser } from "../../models/User.model";
import { CustomError } from "../../utils";
import FcmService from "../fcm/fcm.service";

class UserCallsServiceImpl {
  async startCall(user: IUser, recieverId: string) {
    const reciever = await Driver.findById(recieverId);

    if (!reciever) {
      throw new CustomError("User not found", 404);
    }

    if (reciever?.onCall) {
      throw new CustomError("Line Busy", 406);
    }

    // user - driver
    const callID = [user._id.toString(), recieverId].join("-");

    const token = reciever?.fcmToken;
    if (!token) {
      throw new CustomError("Unable to place calls at the moment!", 400);
    }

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

    // const update = await User.findByIdAndUpdate(
    //   user._id,
    //   {
    //     onCall: true,
    //   },
    // );

    // reciever.updateOne({
    //   onCall: true,
    // });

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
    const sender = await Driver.findById(senderId);

    if (!sender) {
      throw new CustomError("User not found", 404);
    }

    await User.findByIdAndUpdate(user._id, {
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
    const [userId, recieverId] = callID.split("-");

    if (!userId || !recieverId) {
      throw new CustomError("Invalid call ID", 400);
    }

    const reciever = await Driver.findById(recieverId);

    if (!reciever) {
      throw new CustomError("User not found", 404);
    }

    if (user.onCall) {
      await User.findByIdAndUpdate(userId, {
        onCall: false,
      });
    }

    if (reciever?.onCall) {
      await Driver.findByIdAndUpdate(recieverId, {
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

    // trigger websocket
    return {
      message: "Call Ended Successfully!",
    };
  }
}

const UserCallsService = new UserCallsServiceImpl();
export default UserCallsService;
