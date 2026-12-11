import { v4 as uuidv4 } from "uuid";
import db, { memoryStore } from "../config/db.js";

export const createEnquiry = async (req, res) => {
  try {
    const { fullName, workEmail, phone, institutionName, portfolioSize, message } = req.body || {};
    if (!fullName || !phone) {
      return res.status(400).json({ success: false, message: "Full Name and Phone number are required." });
    }

    const enquiry = {
      id: "enq_" + uuidv4().slice(0, 8),
      full_name: fullName,
      email: workEmail || "",
      phone,
      company: institutionName || "Financial Institution",
      portfolio_size: portfolioSize || "Not specified",
      message: message || "General Consultation Request",
      status: "NEW",
      created_at: new Date().toISOString()
    };

    memoryStore.enquiries = memoryStore.enquiries || [];
    memoryStore.enquiries.unshift(enquiry);

    // If PostgreSQL pool is active, record into enquiries table
    if (db.isPgActive && db.isPgActive()) {
      try {
        await db.query(
          `INSERT INTO enquiries (id, full_name, email, phone, company, message, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [enquiry.id, enquiry.full_name, enquiry.email, enquiry.phone, enquiry.company, enquiry.message, enquiry.status]
        );
      } catch (pgErr) {
        // Enquiries fallback captured in memoryStore
      }
    }

    return res.status(201).json({
      success: true,
      message: "Enquiry submitted successfully. A specialist will contact you shortly.",
      data: enquiry
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
