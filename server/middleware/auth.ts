import { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { getDatabase } from "../db/mongodb";
import { initFirebaseAdmin, verifyFirebaseIdToken } from "../utils/firebaseAdmin";

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key";

export interface AuthenticatedRequest extends Request {
  userId?: string;
  userType?: string;
  email?: string;
  role?: string;
}

export const authenticateToken: RequestHandler = async (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({
      success: false,
      error: "Access token required",
    });
  }

  // First try native JWT
  try {
    const decoded: any = jwt.verify(token, JWT_SECRET);
    (req as any).userId = decoded.userId;
    (req as any).userType = decoded.userType;
    (req as any).email = decoded.email;
    (req as any).role = decoded.role;
    return next();
  } catch (e) {
    // continue to Firebase fallback
  }

  // Fallback: verify as Firebase ID token
  try {
    initFirebaseAdmin();
    const decoded: any = await verifyFirebaseIdToken(token);

    const db = getDatabase();
    const email = decoded.email || "";
    const phone = decoded.phone_number || "";
    const firebaseUid = decoded.uid;

    let user = await db.collection("users").findOne({
      $or: [
        { email: { $eq: email, $ne: "" } },
        { phone: { $eq: phone, $ne: "" } },
        { firebaseUid },
      ],
    });

    if (!user) {
      const newUser = {
        name: email?.split("@")[0] || phone || "User",
        email,
        phone,
        password: "",
        userType: "seller",
        firebaseUid,
        phoneVerified: !!phone,
        emailVerified: !!email,
        preferences: {
          propertyTypes: [],
          priceRange: { min: 0, max: 10000000 },
          locations: [],
        },
        favorites: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any;
      const result = await db.collection("users").insertOne(newUser);
      user = { _id: result.insertedId, ...newUser } as any;
    } else {
      await db.collection("users").updateOne(
        { _id: user._id },
        { $set: { lastLogin: new Date(), updatedAt: new Date(), firebaseUid } },
      );
    }

    (req as any).userId = user._id.toString();
    (req as any).userType = user.userType || "seller";
    (req as any).email = user.email;
    (req as any).role = user.role || user.userType;

    return next();
  } catch (err) {
    return res.status(403).json({
      success: false,
      error: "Invalid or expired token",
    });
  }
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  const userType = (req as any).userType;
  const role = (req as any).role;

  console.log("🔐 Admin middleware check:", { userType, role, userId: (req as any).userId });

  // Allow admin userType or staff userType with any role
  if (userType !== "admin" && userType !== "staff") {
    console.log("❌ Access denied - not admin or staff");
    return res.status(403).json({
      success: false,
      error: "Admin access required",
    });
  }

  console.log("✅ Admin access granted");
  next();
};

export const requireSellerOrAgent: RequestHandler = (req, res, next) => {
  const userType = (req as any).userType;

  if (!["seller", "agent", "admin"].includes(userType)) {
    return res.status(403).json({
      success: false,
      error: "Seller or agent access required",
    });
  }

  next();
};

// Role-based permission checking
export const requirePermission = (permission: string): RequestHandler => {
  return (req, res, next) => {
    const userType = (req as any).userType;
    const role = (req as any).role;

    // Admin always has all permissions
    if (userType === "admin") {
      return next();
    }

    // Staff members need to have specific permissions based on their role
    if (userType === "staff") {
      const rolePermissions: Record<string, string[]> = {
        super_admin: ["*"], // Super admin has all permissions
        content_manager: [
          "content.view", "content.create", "content.manage", "blog.manage", "blog.view"
        ],
        sales_manager: [
          "users.view", "sellers.manage", "sellers.verify", "sellers.view",
          "payments.view", "packages.manage", "ads.view", "analytics.view"
        ],
        support_executive: [
          "users.view", "support.view", "reports.view", "content.view"
        ],
        admin: [
          "content.view", "users.view", "ads.view", "analytics.view"
        ]
      };

      const userPermissions = rolePermissions[role] || [];

      // Check if user has the required permission or super admin access
      if (userPermissions.includes("*") || userPermissions.includes(permission)) {
        return next();
      }
    }

    return res.status(403).json({
      success: false,
      error: `Permission required: ${permission}`,
    });
  };
};
