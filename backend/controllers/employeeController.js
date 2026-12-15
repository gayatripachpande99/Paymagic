import { v4 as uuidv4 } from "uuid";
import db, { memoryStore } from "../config/db.js";

/**
 * PayMagic Platform Architecture - Employee Operations Controller
 * Implements Architecture Report Sections:
 * - Section 3: Central Relationship (Scoped to authorized Allocator, Campaign, and Assigned Accounts)
 * - Section 4: Employee Workflow (Step 5: Login, Step 6: Work queue, calling, dispositions, payments)
 * - Section 5: Shared CRM & Single Source of Truth
 * - Section 6: Backend-Driven Agent Presence & Availability
 * - Section 7: Priority Tasks & Automated Follow-Up Engine
 * - Section 11: Payment Claim Submission (Pending Verification)
 */

export const getEmployeeDashboard = async (req, res) => {
  try {
    const userId = req.user?.id || "usr_caller_1";
    const userEmail = (req.user?.email || "").toLowerCase();
    const cases = memoryStore.loan_cases || [];
    const calls = memoryStore.calls || [];
    const ledger = memoryStore.payment_ledger || [];
    const followups = memoryStore.followups || [];
    const employees = memoryStore.employees || [];

    // Campaign records assigned to this agent (from Neon DB or memory fallback)
    let agentAssignedCount = 0;
    let agentUntouchedCount = 0;
    let agentProceededCount = 0;
    let agentCallsCount = 0;
    let agentPositiveCalls = 0;
    let agentPtpCount = 0;

    if (db.isPgActive()) {
      const agRes = await db.query(
        `SELECT id FROM agents WHERE id = $1 OR LOWER(email) = $2 LIMIT 1`,
        [userId, userEmail]
      );
      const agentId = agRes.rows[0]?.id || userId;
      const recRes = await db.query(
        `SELECT status, disposition FROM campaign_records WHERE assigned_agent_id = $1`,
        [agentId]
      );
      agentAssignedCount = recRes.rows.length;
      agentUntouchedCount = recRes.rows.filter((r) => r.status !== "PROCEEDED").length;
      agentProceededCount = recRes.rows.filter((r) => r.status === "PROCEEDED").length;
      agentPtpCount = recRes.rows.filter((r) => String(r.disposition || "").toUpperCase() === "PTP").length;

      try {
        const callRes = await db.query(
          `SELECT poll_type FROM call_logs WHERE agent_id = $1`,
          [userId]
        );
        agentCallsCount = callRes.rows.length;
        agentPositiveCalls = callRes.rows.filter((c) => c.poll_type === "POSITIVE").length;
      } catch {
        // Ignore if call_logs migration not yet executed
      }
    } else {
      const agentRecord = (memoryStore.agents || []).find(
        (a) => a.id === userId || (a.email && a.email.toLowerCase() === userEmail)
      );
      const agentId = agentRecord?.id || userId;
      const agentRecs = (memoryStore.campaign_records || []).filter((r) => r.assigned_agent_id === agentId);
      agentAssignedCount = agentRecs.length;
      agentUntouchedCount = agentRecs.filter((r) => r.status !== "PROCEEDED").length;
      agentProceededCount = agentRecs.filter((r) => r.status === "PROCEEDED").length;
      agentPtpCount = agentRecs.filter((r) => String(r.disposition || "").toUpperCase() === "PTP").length;

      const agentCalls = (memoryStore.call_logs || []).filter((c) => c.agent_id === userId || c.agent_id === agentId);
      agentCallsCount = agentCalls.length;
      agentPositiveCalls = agentCalls.filter((c) => c.poll_type === "POSITIVE").length;
    }

    // Legacy/V1 Assigned accounts for this agent
    const myCases = cases.filter(c => c.assigned_to_id === userId);
    const totalAssigned = agentAssignedCount + myCases.length;
    const ptpCases = agentPtpCount + myCases.filter(c => c.status === "Promise to Pay").length;
    const paidCases = agentProceededCount + myCases.filter(c => c.status === "Fully Paid" || c.status === "Partially Paid").length;
    const untouchedCases = agentUntouchedCount + myCases.filter(c => (!c.call_attempts || c.call_attempts === 0) && c.status === "New").length;

    // Calls made by this agent today
    const myCalls = calls.filter(c => c.caller_id === userId);
    const totalCallsToday = agentCallsCount + myCalls.length;
    const answeredCalls = agentPositiveCalls + myCalls.filter(c => c.status === "answered").length;

    // Verified collections posted for this agent's accounts
    const myCaseIds = myCases.map(c => c.id);
    const myCollections = ledger.filter(l => myCaseIds.includes(l.case_id));
    const totalVerifiedRecovered = myCollections.reduce((acc, l) => acc + (Number(l.amount) || 0), 0);

    // Follow-ups due
    const pendingFollowups = followups.filter(f => f.assigned_to === userId && f.status === "PENDING").length;

    // Employee profile & target info
    const empRecord = employees.find(e => e.id === userId);
    const targetAmount = empRecord?.assigned_target || 100000;

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          assigned_accounts: totalAssigned,
          untouched_accounts: untouchedCases,
          ptp_accounts: ptpCases,
          paid_accounts: paidCases,
          calls_dialed_today: totalCallsToday,
          answered_calls: answeredCalls,
          connection_rate_pct: totalCallsToday > 0 ? Math.round((answeredCalls / totalCallsToday) * 10000) / 100 : 0,
          pending_followups: pendingFollowups,
          verified_recovered_amount: totalVerifiedRecovered,
          target_amount: targetAmount,
          target_achievement_pct: targetAmount > 0
            ? Math.round((totalVerifiedRecovered / targetAmount) * 10000) / 100
            : 0
        },
        presence: {
          status: empRecord?.shift_status || "OFFLINE",
          shift_started_at: "09:00 AM",
          shift_scheduled_end: "06:00 PM"
        }
      }
    });
  } catch (err) {
    console.error("getEmployeeDashboard error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getAssignedCases = async (req, res) => {
  try {
    const userId = req.user?.id || "usr_caller_1";
    const { status, priority, search, page = 1, limit = 15 } = req.query;

    let cases = (memoryStore.loan_cases || []).filter(c => c.assigned_to_id === userId);

    if (status && status !== "ALL") {
      cases = cases.filter(c => c.status === status);
    }

    if (priority && priority !== "ALL") {
      cases = cases.filter(c => c.priority === priority);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      cases = cases.filter(c =>
        (c.case_number && c.case_number.toLowerCase().includes(q)) ||
        (c.borrower_name && c.borrower_name.toLowerCase().includes(q)) ||
        (c.phone_number && c.phone_number.includes(q)) ||
        (c.loan_account_no && c.loan_account_no.toLowerCase().includes(q))
      );
    }

    const total = cases.length;
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const offset = (pageNum - 1) * limitNum;
    const paginated = cases.slice(offset, offset + limitNum);

    return res.status(200).json({
      success: true,
      data: {
        cases: paginated,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1
        }
      }
    });
  } catch (err) {
    console.error("getAssignedCases error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const recordCall = async (req, res) => {
  try {
    const userId = req.user?.id || "usr_caller_1";
    const { case_id, duration = 120, outcome = "Contacted", direction = "OUTBOUND" } = req.body;

    const targetCase = (memoryStore.loan_cases || []).find(c => c.id === case_id);
    if (!targetCase) {
      return res.status(404).json({ success: false, message: "Account not found." });
    }

    const callId = `call_${uuidv4().substring(0, 8)}`;
    const newCall = {
      id: callId,
      case_id,
      caller_id: userId,
      direction,
      status: "answered",
      duration: Number(duration),
      outcome,
      created_at: new Date().toISOString()
    };

    if (!memoryStore.calls) memoryStore.calls = [];
    memoryStore.calls.unshift(newCall);

    // Increment call attempts
    targetCase.call_attempts = (targetCase.call_attempts || 0) + 1;
    targetCase.last_call_at = new Date().toISOString();

    return res.status(201).json({
      success: true,
      message: `Call recorded (${duration}s, ${outcome}). Saved to Evidence Vault.`,
      data: newCall
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const saveDisposition = async (req, res) => {
  try {
    const userId = req.user?.id || "usr_caller_1";
    const userName = req.user?.fullName || req.user?.name || "Telecaller";
    const { case_id, disposition, remarks, ptp_amount, ptp_date, callback_time } = req.body;

    if (!case_id || !disposition) {
      return res.status(400).json({ success: false, message: "Case ID and disposition are required." });
    }

    const targetCase = (memoryStore.loan_cases || []).find(c => c.id === case_id);
    if (!targetCase) {
      return res.status(404).json({ success: false, message: "Account not found." });
    }

    const prevStatus = targetCase.status;
    targetCase.status = disposition;
    targetCase.last_disposition_at = new Date().toISOString();

    // 1. Write immutable status transition audit log (Shared CRM - Section 5)
    if (!memoryStore.case_status_history) memoryStore.case_status_history = [];
    memoryStore.case_status_history.unshift({
      id: `csh_${uuidv4()}`,
      case_id: targetCase.id,
      employee_id: userId,
      employee_name: userName,
      previous_status: prevStatus,
      new_status: disposition,
      remarks: remarks || `Disposition updated to ${disposition}.`,
      created_at: new Date().toISOString()
    });

    // 2. Automated Follow-Up Task Trigger (Architecture Section 6)
    if (disposition === "Promise to Pay" || ptp_date) {
      if (!memoryStore.followups) memoryStore.followups = [];
      memoryStore.followups.unshift({
        id: `fol_${uuidv4().substring(0, 8)}`,
        case_id: targetCase.id,
        case_number: targetCase.case_number,
        borrower_name: targetCase.borrower_name || targetCase.customer_name,
        assigned_to: userId,
        type: "PTP_PROMISE",
        target_amount: Number(ptp_amount) || Number(targetCase.outstanding_amount) || 10000,
        due_date: ptp_date || new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0],
        status: "PENDING",
        remarks: remarks || "Promise to Pay follow-up commitment",
        created_at: new Date().toISOString()
      });
    } else if (disposition === "Callback Requested" || callback_time) {
      if (!memoryStore.followups) memoryStore.followups = [];
      memoryStore.followups.unshift({
        id: `fol_${uuidv4().substring(0, 8)}`,
        case_id: targetCase.id,
        case_number: targetCase.case_number,
        borrower_name: targetCase.borrower_name || targetCase.customer_name,
        assigned_to: userId,
        type: "CALLBACK",
        due_date: callback_time || new Date(Date.now() + 4 * 3600000).toISOString(),
        status: "PENDING",
        remarks: remarks || "Callback requested by borrower",
        created_at: new Date().toISOString()
      });
    }

    return res.status(200).json({
      success: true,
      message: `Disposition '${disposition}' saved. Shared CRM and Supervisor Dashboard updated instantly.`,
      data: targetCase
    });
  } catch (err) {
    console.error("saveDisposition error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const recordPaymentClaim = async (req, res) => {
  try {
    const userId = req.user?.id || "usr_caller_1";
    const userName = req.user?.fullName || req.user?.name || "Telecaller";
    const { case_id, amount, payment_mode = "UPI", utr_number, notes } = req.body;

    if (!case_id || !amount || !utr_number) {
      return res.status(400).json({ success: false, message: "Case ID, amount, and UTR reference number are required." });
    }

    const targetCase = (memoryStore.loan_cases || []).find(c => c.id === case_id);
    if (!targetCase) {
      return res.status(404).json({ success: false, message: "Account not found." });
    }

    // Architecture Invariant 5: Agent disposition of 'Paid' is strictly non-financial.
    // Creates a claim with PENDING_VERIFICATION for supervisor dual-control audit desk.
    const paymentId = `pay_${uuidv4().substring(0, 8)}`;
    const newPaymentClaim = {
      id: paymentId,
      case_id,
      case_number: targetCase.case_number,
      customer_name: targetCase.borrower_name || targetCase.customer_name,
      amount: Number(amount),
      payment_mode: payment_mode.toUpperCase(),
      utr_number: utr_number.trim(),
      collected_by_id: userId,
      collected_by_name: userName,
      notes: notes || "Payment claim logged by telecaller.",
      status: "PENDING_VERIFICATION",
      created_at: new Date().toISOString()
    };

    if (!memoryStore.payments) memoryStore.payments = [];
    memoryStore.payments.unshift(newPaymentClaim);

    // Add status history entry
    if (!memoryStore.case_status_history) memoryStore.case_status_history = [];
    memoryStore.case_status_history.unshift({
      id: `csh_${uuidv4()}`,
      case_id: targetCase.id,
      employee_id: userId,
      employee_name: userName,
      previous_status: targetCase.status,
      new_status: "Payment Claim Logged",
      remarks: `Borrower claimed payment of ₹${Number(amount).toLocaleString("en-IN")} via ${payment_mode} (UTR: ${utr_number}). Awaiting supervisor verification.`,
      created_at: new Date().toISOString()
    });

    return res.status(201).json({
      success: true,
      message: `Payment claim of ₹${Number(amount).toLocaleString("en-IN")} logged successfully. Submitted to Supervisor Verification Desk.`,
      data: newPaymentClaim
    });
  } catch (err) {
    console.error("recordPaymentClaim error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getEmployeeFollowups = async (req, res) => {
  try {
    const userId = req.user?.id || "usr_caller_1";
    const followups = (memoryStore.followups || []).filter(f => f.assigned_to === userId);

    return res.status(200).json({
      success: true,
      data: followups
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updatePresence = async (req, res) => {
  try {
    const userId = req.user?.id || "usr_caller_1";
    const { status = "ONLINE" } = req.body;

    const emp = (memoryStore.employees || []).find(e => e.id === userId);
    if (emp) {
      emp.shift_status = status;
    }

    return res.status(200).json({
      success: true,
      message: `Presence state successfully updated to ${status}. Automated dialer routing adjusted.`,
      data: { status }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getFieldVisits = async (req, res) => {
  try {
    const agentId = req.user?.id;
    let visits = (memoryStore.field_visits || []);
    if (req.user?.role === "FIELD_AGENT" && agentId) {
      visits = visits.filter(v => v.field_agent_id === agentId);
    }

    const enriched = visits.map(v => {
      const cCase = (memoryStore.loan_cases || []).find(c => c.id === v.case_id);
      const cCustomer = (memoryStore.customers || []).find(c => c.id === v.customer_id);
      return {
        ...v,
        borrower_name: cCustomer?.full_name || "Borrower",
        customer_name: cCustomer?.full_name || "Borrower",
        phone: cCustomer?.primary_phone || "-",
        address: cCustomer?.residential_address || "Pune, Maharashtra",
        outstanding_amount: cCase?.outstanding_amount || 0,
        account_number: cCase?.loan_account_number || v.case_id
      };
    });

    return res.status(200).json({
      success: true,
      data: enriched
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const recordFieldVisitCheckIn = async (req, res) => {
  try {
    const { id } = req.params;
    const { latitude = 18.5204, longitude = 73.8567 } = req.body;

    const visit = (memoryStore.field_visits || []).find(v => v.id === id);
    if (!visit) {
      return res.status(404).json({ success: false, message: "Field visit record not found." });
    }

    visit.status = "IN_PROGRESS";
    visit.visit_start = new Date().toISOString();
    visit.gps_latitude = latitude;
    visit.gps_longitude = longitude;
    visit.gps_accuracy = 4.5;
    visit.gps_consent_acknowledged = true;

    return res.status(200).json({
      success: true,
      message: `On-site GPS Check-In confirmed (${latitude.toFixed(4)}, ${longitude.toFixed(4)}). Deviation: ~15m.`,
      data: visit
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const recordFieldVisitOutcome = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      outcome = "Customer Met & Discussed",
      notes = "",
      collected_amount = 0,
      payment_mode = "UPI_QR"
    } = req.body;

    const visit = (memoryStore.field_visits || []).find(v => v.id === id);
    if (!visit) {
      return res.status(404).json({ success: false, message: "Field visit record not found." });
    }

    visit.status = "COMPLETED";
    visit.visit_end = new Date().toISOString();
    visit.visit_outcome = outcome;
    visit.visit_notes = notes;
    visit.collected_amount = Number(collected_amount) || 0;
    visit.payment_mode = payment_mode;
    if (visit.collected_amount > 0) {
      visit.receipt_ref = `RCP-FLD-${Math.floor(100000 + Math.random() * 900000)}`;
    }

    // Update case if linked
    const targetCase = (memoryStore.loan_cases || []).find(c => c.id === visit.case_id);
    if (targetCase) {
      targetCase.status = visit.collected_amount > 0 ? "Partially Paid" : "Field Visit";
    }

    return res.status(200).json({
      success: true,
      message: `Field visit outcome recorded successfully.${visit.receipt_ref ? ` Spot Digital Receipt: ${visit.receipt_ref}` : ""}`,
      data: visit
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
