import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import db from "../config/db.js";

const isProd = process.env.NODE_ENV === "production";

// Secrets must come from environment variables. In non-production only, an
// ephemeral per-boot secret keeps the app runnable without committed fallbacks
// (tokens simply invalidate on restart).
const devFallback = () => crypto.randomBytes(32).toString("hex");
export const JWT_SECRET = process.env.JWT_SECRET || (isProd ? null : devFallback());
export const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || (isProd ? null : devFallback());

/**
 * Generate Access and Refresh Token pair
 */
export const generateTokens = (user) => {
  if (!JWT_SECRET || !REFRESH_SECRET) {
    throw new Error("JWT_SECRET and JWT_REFRESH_SECRET must be defined in production.");
  }
  const payload = {
    id: user.id,
    employeeId: user.employee_id,
    email: user.email,
    role: user.role,
    fullName: user.full_name
  };

  const tokenExpiry = process.env.ACCESS_TOKEN_EXPIRES_IN || (isProd ? "8h" : "24h");
  const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: tokenExpiry });
  const refreshToken = jwt.sign({ id: user.id }, REFRESH_SECRET, { expiresIn: "7d" });

  return { accessToken, refreshToken };
};

/**
 * JWT Authentication Middleware
 */
export const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authorization token missing or malformed."
    });
  }

  const token = authHeader.split(" ")[1];

  if (isProd && !process.env.JWT_SECRET) {
    return res.status(500).json({
      success: false,
      message: "Server configuration error: JWT_SECRET must be defined in production."
    });
  }

  if (!JWT_SECRET) {
    return res.status(401).json({
      success: false,
      message: "Invalid, expired, or revoked authentication token."
    });
  }

  let decodedUser = null;
  try {
    decodedUser = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  } catch (error) {
    // Invalid or expired token
  }

  if (decodedUser) {
    req.user = decodedUser;
    return next();
  }

  return res.status(401).json({
    success: false,
    message: "Invalid, expired, or revoked authentication token."
  });
};

export const protect = authenticate;

/**
 * Role-Based Access Control (RBAC) Guard
 * Allowed roles: SUPER_ADMIN, ADMIN, SUPERVISOR, CALLER, FIELD_AGENT
 */
export const requireRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Role '${req.user.role}' is not authorized to access this resource. Required: [${allowedRoles.join(", ")}]`
      });
    }

    next();
  };
};

/**
 * Enforce Fair-Practice Calling Hours (08:00 to 19:00 IST)
 */
export const checkCallingHours = (req, res, next) => {
  // Get current time in Indian Standard Time (UTC + 5:30)
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const istDate = new Date(utc + 3600000 * 5.5);
  const istHour = istDate.getHours();
  const istMinute = istDate.getMinutes();

  const startHour = parseInt(process.env.CALLING_HOURS_START || "8", 10);
  const endHour = parseInt(process.env.CALLING_HOURS_END || "19", 10);

  // SECURITY: Fair Practice Calling Hours (08:00 - 19:00 IST) enforced strictly.
  // Client headers/query params (e.g. x-bypass-hours) are rejected.
  const isOffHoursAllowed = process.env.ALLOW_OFF_HOURS_CALLING === "true";
  if (!isOffHoursAllowed && (istHour < startHour || (istHour >= endHour && istMinute > 0))) {
    return res.status(403).json({
      success: false,
      message: `Calling outside permissible recovery hours (${startHour}:00 - ${endHour}:00 IST) is strictly prohibited under ethical recovery regulations.`
    });
  }

  next();
};

/**
 * Mask sensitive customer information based on user role
 */
export const maskCustomerForRole = (customer, role) => {
  if (!customer) return null;
  const isPrivileged = ["SUPER_ADMIN", "ADMIN"].includes(role);

  return {
    ...customer,
    phone_raw: isPrivileged ? customer.phone_raw : undefined,
    phone: isPrivileged ? customer.phone_raw : customer.phone_masked
  };
};
