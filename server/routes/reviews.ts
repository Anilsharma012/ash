import { RequestHandler } from "express";
import { getDatabase } from "../db/mongodb";
import { ApiResponse } from "@shared/types";
import { ObjectId } from "mongodb";

export interface Review {
  _id?: string;
  propertyId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  status: "published" | "pending" | "rejected";
  createdAt: Date;
  updatedAt: Date;
}

export interface ReviewSummary {
  averageRating: number;
  totalReviews: number;
  ratingBreakdown: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
}

// Get review summary for a property
export const getReviewSummary: RequestHandler = async (req, res) => {
  try {
    const db = getDatabase();
    const { propertyId } = req.params;

    // Get all published reviews for this property
    const reviews = await db
      .collection("testimonials")
      .find({ 
        propertyId,
        status: "approved"
      })
      .toArray();

    const totalReviews = reviews.length;
    
    if (totalReviews === 0) {
      const response: ApiResponse<ReviewSummary> = {
        success: true,
        data: {
          averageRating: 0,
          totalReviews: 0,
          ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
        },
      };
      return res.json(response);
    }

    // Calculate average rating
    const totalRating = reviews.reduce((sum, review) => sum + review.rating, 0);
    const averageRating = totalRating / totalReviews;

    // Calculate rating breakdown
    const ratingBreakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach(review => {
      if (review.rating >= 1 && review.rating <= 5) {
        ratingBreakdown[review.rating as keyof typeof ratingBreakdown]++;
      }
    });

    const response: ApiResponse<ReviewSummary> = {
      success: true,
      data: {
        averageRating,
        totalReviews,
        ratingBreakdown,
      },
    };

    res.json(response);
  } catch (error) {
    console.error("Error fetching review summary:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch review summary",
    });
  }
};

// Get reviews for a property
export const getPropertyReviews: RequestHandler = async (req, res) => {
  try {
    const db = getDatabase();
    const { slug } = req.params;
    const { page = "1", limit = "10", status = "published", sort = "newest", rating } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // First, try to find property by slug, then by ID
    let propertyId = slug;
    
    // If slug is not a valid ObjectId, try to find property by slug
    if (slug && slug.length !== 24) {
      const property = await db.collection("properties").findOne({ slug });
      if (property) {
        propertyId = property._id.toString();
      } else {
        return res.status(404).json({
          success: false,
          error: "Property not found",
        });
      }
    }

    const filter: any = { 
      propertyId,
      status: status === "published" ? "approved" : status 
    };
    
    if (rating && rating !== "all") {
      filter.rating = parseInt(rating as string);
    }

    // Determine sort order
    let sortObj: any = { createdAt: -1 }; // default: newest
    if (sort === "rating_desc") {
      sortObj = { rating: -1, createdAt: -1 };
    } else if (sort === "rating_asc") {
      sortObj = { rating: 1, createdAt: -1 };
    }

    const reviews = await db
      .collection("testimonials")
      .find(filter, { projection: { email: 0 } })
      .sort(sortObj)
      .skip(skip)
      .limit(limitNum)
      .toArray();

    const total = await db.collection("testimonials").countDocuments(filter);

    // Transform testimonials to review format
    const transformedReviews = reviews.map(testimonial => ({
      _id: testimonial._id.toString(),
      propertyId: testimonial.propertyId,
      userId: testimonial.userId || testimonial._id.toString(), // fallback
      userName: testimonial.name,
      rating: testimonial.rating,
      comment: testimonial.comment,
      status: testimonial.status === "approved" ? "published" : testimonial.status,
      createdAt: testimonial.createdAt,
      updatedAt: testimonial.updatedAt,
    }));

    const response: ApiResponse<{
      reviews: Review[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        pages: number;
      };
    }> = {
      success: true,
      data: {
        reviews: transformedReviews,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum),
        },
      },
    };

    res.json(response);
  } catch (error) {
    console.error("Error fetching property reviews:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch reviews",
    });
  }
};

// Create a review
export const createReview: RequestHandler = async (req, res) => {
  try {
    const db = getDatabase();
    const { propertyId, rating, comment } = req.body;
    const userId = (req as any).userId; // Get from auth middleware
    const userEmail = (req as any).email;

    console.log("🔍 Create review auth check:", { userId, userEmail, hasPropertyId: !!propertyId });

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Authentication required",
      });
    }

    if (!propertyId || !rating || !comment) {
      return res.status(400).json({
        success: false,
        error: "Property ID, rating, and comment are required",
      });
    }

    if (rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        error: "Rating must be between 1 and 5",
      });
    }

    // Check if user already reviewed this property
    const existingReview = await db
      .collection("testimonials")
      .findOne({ propertyId, userId });

    if (existingReview) {
      return res.status(400).json({
        success: false,
        error: "You have already reviewed this property",
      });
    }

    // Get user name from token email or use "Anonymous"
    const userName = userEmail ? userEmail.split('@')[0] : "Anonymous";

    // Create testimonial (review)
    const testimonial = {
      name: userName,
      email: userEmail || "",
      rating: parseInt(rating),
      comment: comment.trim(),
      propertyId,
      userId,
      status: "pending", // Reviews require approval
      featured: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await db.collection("testimonials").insertOne(testimonial);

    const response: ApiResponse<{ _id: string }> = {
      success: true,
      data: { _id: result.insertedId.toString() },
    };

    res.json(response);
  } catch (error) {
    console.error("Error creating review:", error);
    res.status(500).json({
      success: false,
      error: "Failed to create review",
    });
  }
};

// Update a review
export const updateReview: RequestHandler = async (req, res) => {
  try {
    const db = getDatabase();
    const { id } = req.params;
    const { rating, comment } = req.body;
    const userId = (req as any).user?.id || (req as any).user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Authentication required",
      });
    }

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: "Invalid review ID",
      });
    }

    // Find the review and check ownership
    const existingReview = await db
      .collection("testimonials")
      .findOne({ _id: new ObjectId(id) });

    if (!existingReview) {
      return res.status(404).json({
        success: false,
        error: "Review not found",
      });
    }

    if (existingReview.userId !== userId) {
      return res.status(403).json({
        success: false,
        error: "You can only edit your own reviews",
      });
    }

    const updateData: any = {
      updatedAt: new Date(),
      status: "pending", // Reset to pending when edited
    };

    if (rating !== undefined) {
      if (rating < 1 || rating > 5) {
        return res.status(400).json({
          success: false,
          error: "Rating must be between 1 and 5",
        });
      }
      updateData.rating = parseInt(rating);
    }

    if (comment !== undefined) {
      updateData.comment = comment.trim();
    }

    const result = await db
      .collection("testimonials")
      .updateOne({ _id: new ObjectId(id) }, { $set: updateData });

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        error: "Review not found",
      });
    }

    const response: ApiResponse<{ message: string }> = {
      success: true,
      data: { message: "Review updated successfully" },
    };

    res.json(response);
  } catch (error) {
    console.error("Error updating review:", error);
    res.status(500).json({
      success: false,
      error: "Failed to update review",
    });
  }
};

// Delete a review
export const deleteReview: RequestHandler = async (req, res) => {
  try {
    const db = getDatabase();
    const { id } = req.params;
    const userId = (req as any).user?.id || (req as any).user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Authentication required",
      });
    }

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: "Invalid review ID",
      });
    }

    // Find the review and check ownership
    const existingReview = await db
      .collection("testimonials")
      .findOne({ _id: new ObjectId(id) });

    if (!existingReview) {
      return res.status(404).json({
        success: false,
        error: "Review not found",
      });
    }

    if (existingReview.userId !== userId) {
      return res.status(403).json({
        success: false,
        error: "You can only delete your own reviews",
      });
    }

    const result = await db
      .collection("testimonials")
      .deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        error: "Review not found",
      });
    }

    const response: ApiResponse<{ message: string }> = {
      success: true,
      data: { message: "Review deleted successfully" },
    };

    res.json(response);
  } catch (error) {
    console.error("Error deleting review:", error);
    res.status(500).json({
      success: false,
      error: "Failed to delete review",
    });
  }
};
