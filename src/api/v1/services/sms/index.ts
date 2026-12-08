// SMS Service implementation
import axios from "axios";

class SMSService {
  private baseUrl = "https://www.bulksmsnigeria.com/api/v1/sms/create";
  private apiToken = process.env.BULKSMS_API_TOKEN;

  async sendSMS(phone: string, message: string) {
    try {
      const response = await axios.post(this.baseUrl, {
        api_token: this.apiToken,
        from: "YourApp", // Sender ID
        to: phone,
        body: message,
        dnd: "2", // Send to DND numbers
      });

      return {
        success: true,
        messageId: response.data.data.id,
        status: response.data.data.status,
      };
    } catch (error: any) {
      console.error("SMS sending failed:", error);
      return {
        success: false,
        error: error.response?.data?.message || "SMS sending failed",
      };
    }
  }

  async sendOTP(phone: string, otp: string) {
    const message = `Your verification code is: ${otp}. Valid for 10 minutes.`;
    return await this.sendSMS(phone, message);
  }
}

export default new SMSService();

// sms (otp)
// whatsapp message (otp)
