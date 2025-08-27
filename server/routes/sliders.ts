import { RequestHandler } from "express";
import { getDatabase } from "../db/mongodb";
import { ApiResponse } from "@shared/types";
import { ObjectId } from "mongodb";

interface Slider {
  _id?: ObjectId;
  title: string;
  subtitle?: string;
  images: string[];
  slug: string;
  linkUrl?: string;
  status: "active" | "inactive";
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Get active sliders (public)
export const getActiveSliders: RequestHandler = async (req, res) => {
  try {
    const db = getDatabase();
    
    // Parse query parameters
    const { status, sort } = req.query;
    
    // Build filter
    const filter: any = {};
    
    if (status === "active") {
      filter.status = "active";
      filter.isActive = true;
    }
    
    // Build sort object
    let sortObj: any = { sortOrder: 1 }; // default sort
    if (sort === "sortOrder:asc") {
      sortObj = { sortOrder: 1 };
    }
    
    const sliders = await db
      .collection("sliders")
      .find(filter)
      .sort(sortObj)
      .toArray();
    
    const response: ApiResponse<Slider[]> = {
      success: true,
      data: sliders as Slider[],
    };
    
    res.json(response);
  } catch (error) {
    console.error("Error fetching sliders:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch sliders",
    });
  }
};

// Get all sliders (admin)
export const getAllSliders: RequestHandler = async (req, res) => {
  try {
    const db = getDatabase();
    
    const sliders = await db
      .collection("sliders")
      .find({})
      .sort({ sortOrder: 1 })
      .toArray();
    
    const response: ApiResponse<Slider[]> = {
      success: true,
      data: sliders as Slider[],
    };
    
    res.json(response);
  } catch (error) {
    console.error("Error fetching all sliders:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch sliders",
    });
  }
};

// Create slider (admin)
export const createSlider: RequestHandler = async (req, res) => {
  try {
    const { title, subtitle, images, slug, linkUrl, status, sortOrder, isActive } = req.body;
    
    if (!title || !images || !Array.isArray(images) || images.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Title and images array are required",
      });
    }
    
    const db = getDatabase();
    
    const sliderData: Omit<Slider, "_id"> = {
      title,
      subtitle: subtitle || "",
      images,
      slug: slug || title.toLowerCase().replace(/\s+/g, '-'),
      linkUrl: linkUrl || "",
      status: status || "active",
      sortOrder: sortOrder || 0,
      isActive: isActive !== false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    const result = await db.collection("sliders").insertOne(sliderData);
    
    const response: ApiResponse<{ id: string }> = {
      success: true,
      data: { id: result.insertedId.toString() },
    };
    
    res.json(response);
  } catch (error) {
    console.error("Error creating slider:", error);
    res.status(500).json({
      success: false,
      error: "Failed to create slider",
    });
  }
};

// Update slider (admin)
export const updateSlider: RequestHandler = async (req, res) => {
  try {
    const { sliderId } = req.params;
    const updates = req.body;
    
    if (!ObjectId.isValid(sliderId)) {
      return res.status(400).json({
        success: false,
        error: "Invalid slider ID",
      });
    }
    
    const db = getDatabase();
    
    const result = await db
      .collection("sliders")
      .updateOne(
        { _id: new ObjectId(sliderId) },
        { 
          $set: { 
            ...updates, 
            updatedAt: new Date() 
          } 
        }
      );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        error: "Slider not found",
      });
    }
    
    const response: ApiResponse<{ updated: boolean }> = {
      success: true,
      data: { updated: true },
    };
    
    res.json(response);
  } catch (error) {
    console.error("Error updating slider:", error);
    res.status(500).json({
      success: false,
      error: "Failed to update slider",
    });
  }
};

// Delete slider (admin)
export const deleteSlider: RequestHandler = async (req, res) => {
  try {
    const { sliderId } = req.params;
    
    if (!ObjectId.isValid(sliderId)) {
      return res.status(400).json({
        success: false,
        error: "Invalid slider ID",
      });
    }
    
    const db = getDatabase();
    
    const result = await db
      .collection("sliders")
      .deleteOne({ _id: new ObjectId(sliderId) });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        error: "Slider not found",
      });
    }
    
    const response: ApiResponse<{ deleted: boolean }> = {
      success: true,
      data: { deleted: true },
    };
    
    res.json(response);
  } catch (error) {
    console.error("Error deleting slider:", error);
    res.status(500).json({
      success: false,
      error: "Failed to delete slider",
    });
  }
};

// Initialize default sliders
export const initializeSliders: RequestHandler = async (req, res) => {
  try {
    const db = getDatabase();

    // Check if sliders already exist
    const existingCount = await db.collection("sliders").countDocuments();

    if (existingCount > 0) {
      return res.json({
        success: true,
        message: "Sliders already initialized",
        count: existingCount,
      });
    }

    // Create default sliders
    const defaultSliders: Omit<Slider, "_id">[] = [
      {
        title: "Find Your Perfect Property",
        subtitle: "Discover amazing properties in your area with verified listings",
        images: ["https://cdn.builder.io/api/v1/image/assets%2F4993b79b8ae445d4ae5618117571cced%2Ffa2e9286339c496d856e6de8806ef00c?format=webp&width=800"],
        slug: "find-perfect-property",
        linkUrl: "/properties",
        status: "active",
        sortOrder: 1,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        title: "Your Dream Home Awaits",
        subtitle: "Browse verified listings with expert guidance",
        images: ["https://cdn.builder.io/api/v1/image/assets%2F4993b79b8ae445d4ae5618117571cced%2Feb795a9f70554d888ddf9669d4b3441d?format=webp&width=800"],
        slug: "dream-home-awaits",
        linkUrl: "/rent",
        status: "active",
        sortOrder: 2,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        title: "Trusted Property Partner",
        subtitle: "Professional service you can rely on",
        images: ["https://cdn.builder.io/api/v1/image/assets%2F4993b79b8ae445d4ae5618117571cced%2F817b72ff3e4f40ee830c7ab0fcd5d25a?format=webp&width=800"],
        slug: "trusted-property-partner",
        linkUrl: "/sale",
        status: "active",
        sortOrder: 3,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    await db.collection("sliders").insertMany(defaultSliders);

    res.json({
      success: true,
      message: "Default sliders initialized successfully",
      count: defaultSliders.length,
    });
  } catch (error) {
    console.error("Error initializing sliders:", error);
    res.status(500).json({
      success: false,
      error: "Failed to initialize sliders",
    });
  }
};
