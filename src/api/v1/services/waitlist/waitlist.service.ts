import WaitlistUser, {
  IWaitlistUser,
} from "@/api/v1/models/WaitlistUser.model";

/**
 * DTO for creating a waitlist user
 */
export interface CreateWaitlistUserDto {
  fullName: string;
  email: string;
}

/**
 * DTO for updating a waitlist user
 */
export interface UpdateWaitlistUserDto {
  fullName?: string;
  email?: string;
}

class WaitlistUserServiceImpl {
  static Model = WaitlistUser;

  async createWaitlistUser(
    data: CreateWaitlistUserDto,
  ): Promise<IWaitlistUser> {
    const user = await WaitlistUser.create(data);
    return user;
  }

  async getWaitlistUsers(query: any = {}, options: any = {}) {
    // Paginate or find all users
    if (options.paginate) {
      return WaitlistUser.paginate(query, options.paginate);
    }
    return WaitlistUser.find(query).sort({ createdAt: -1 });
  }

  async getWaitlistUserById(userId: string) {
    return WaitlistUser.findById(userId);
  }

  async updateWaitlistUser(userId: string, data: UpdateWaitlistUserDto) {
    return WaitlistUser.findByIdAndUpdate(userId, data, { new: true });
  }

  async deleteWaitlistUser(userId: string) {
    return WaitlistUser.findByIdAndDelete(userId);
  }
}

const WaitlistUserService = new WaitlistUserServiceImpl();
export default WaitlistUserService;
