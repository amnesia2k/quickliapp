import { Request, Response } from "express";
import thoughtService from "../../services/support/thought.service";
import respond from "../../utils/respond";

// Rider sends a thought
export const sendThought = async (req: Request, res: Response) => {
  const { category, message } = req.body;
  const userId = req.user._id;

  const thought = await thoughtService.sendThought({
    userId,
    category,
    message,
    userType: "rider",
  });

  respond(res, 201, "Thought shared successfully", thought);
};

// Rider gets all their thoughts
export const getRiderThoughts = async (req: Request, res: Response) => {
  const userId = req.user._id;

  const thoughts = await thoughtService.getUserThoughts(userId, "rider");

  respond(res, 200, "Rider thoughts retrieved successfully", thoughts);
};
