import { Request, Response } from "express";
import thoughtService from "../../services/support/thought.service";
import respond from "../../utils/respond";

// User sends a thought
export const sendThought = async (req: Request, res: Response) => {
  const { category, message } = req.body;
  const userId = req.user._id;

  const thought = await thoughtService.sendThought({
    userId,
    category,
    userType: "user",
    message,
  });

  respond(res, 201, "Thought shared successfully", thought);
};

// User gets all their thoughts
export const getUserThoughts = async (req: Request, res: Response) => {
  const userId = req.user._id;

  const thoughts = await thoughtService.getUserThoughts(userId);

  respond(res, 200, "User thoughts retrieved successfully", thoughts);
};
