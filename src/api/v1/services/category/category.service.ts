import Category, { ICategory } from "../../models/Category.model";
import Outlet from "../../models/Outlet.model";
import { ObjectId, Types } from "mongoose";

type CategoryWithCount = ICategory & { productCount: number };

class ICategoryService {
  /**
   * Create a new category for an outlet.
   * The businessId is derived from the outletId.
   * @param outletId - The outlet ObjectId
   * @param data - Category data (name, logo, description, etc.)
   */
  async createCategory(
    outletId: ObjectId,
    data: Partial<
      Omit<
        ICategory,
        "_id" | "businessId" | "outletId" | "createdAt" | "updatedAt"
      >
    > & {
      name: string;
      logo?: string;
      description?: string;
    },
  ): Promise<ICategory> {
    // Get the businessId from the outlet
    const outlet = await Outlet.findById(outletId);
    if (!outlet) {
      throw new Error("Outlet not found");
    }
    const businessId = outlet.businessId;

    const category = new Category({
      businessId,
      outletId,
      ...data,
    });
    await category.save();
    return category;
  }

  /**
   * Get all categories for an outlet
   * @param outletId - The outlet ObjectId (optional)
   */
  async getCategories(outletId?: ObjectId): Promise<CategoryWithCount[]> {
    const matchStage = outletId
      ? [
          {
            $match: {
              outletId:
                typeof outletId === "string"
                  ? new Types.ObjectId(outletId)
                  : outletId,
            },
          },
        ]
      : [];

    return Category.aggregate<CategoryWithCount>([
      ...matchStage,
      {
        $lookup: {
          from: "products",
          let: { categoryId: "$_id", outletId: "$outletId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$categoryId", "$$categoryId"] },
                    { $eq: ["$outletId", "$$outletId"] },
                    { $ne: ["$isDeleted", true] },
                  ],
                },
              },
            },
            { $count: "count" },
          ],
          as: "productCount",
        },
      },
      {
        $addFields: {
          productCount: {
            $ifNull: [{ $arrayElemAt: ["$productCount.count", 0] }, 0],
          },
        },
      },
    ]);
  }

  /**
   * Get a single category by its id and outletId
   * @param outletId - The outlet ObjectId
   * @param categoryId - The category ObjectId
   */
  async getCategoryById(
    outletId: ObjectId,
    categoryId: ObjectId,
  ): Promise<ICategory | null> {
    return Category.findOne({ _id: categoryId, outletId });
  }

  /**
   * Update a category by its id and outletId
   * @param outletId - The outlet ObjectId
   * @param categoryId - The category ObjectId
   * @param data - Fields to update
   */
  async updateCategory(
    outletId: ObjectId,
    categoryId: ObjectId,
    data: Partial<
      Omit<
        ICategory,
        "_id" | "businessId" | "outletId" | "createdAt" | "updatedAt"
      >
    >,
  ): Promise<ICategory | null> {
    return Category.findOneAndUpdate(
      { _id: categoryId, outletId },
      { $set: data },
      { new: true },
    );
  }

  /**
   * Delete a category by its id and outletId
   * @param outletId - The outlet ObjectId
   * @param categoryId - The category ObjectId
   */
  async deleteCategory(
    outletId: ObjectId,
    categoryId: ObjectId,
  ): Promise<ICategory | null> {
    return Category.findOneAndDelete({ _id: categoryId, outletId });
  }
}

const CategoryService = new ICategoryService();
export default CategoryService;
