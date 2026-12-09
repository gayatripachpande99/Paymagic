
import pg from "pg";
import { v4 as uuidv4 } from "uuid";
import { createSeedData } from "../data/seedData.js";
import { indexService } from "../services/indexService.js";
import { cacheService } from "../services/cacheService.js";
import { runMigrations } from "../scripts/runMigrations.js";

const { Pool } = pg;

let pool = null;
let isPgActive = false;

const getSslConfig = (connString) => {
  if (process.env.PGSSL === "true" || process.env.PGSSL === "require") {
    return { rejectUnauthorized: false };
  }
  if (process.env.PGSSL === "false" || process.env.PGSSL === "disable") {
    return false;
  }
  if (connString) {
    if (connString.includes("sslmode=disable") || connString.includes("localhost") || connString.includes("127.0.0.1")) {
      return false;
    }
    if (
      connString.includes("neon.tech") ||
      connString.includes("supabase") ||
      connString.includes("render.com") ||
      connString.includes("amazonaws.com") ||
      connString.includes("sslmode=require")
    ) {
      return { rejectUnauthorized: false };
    }
  }
  return false;
};

// Relational memory store used when external PostgreSQL is not configured or in dev fallback
export const memoryStore = {
  roles: [],
  users: [],
  employees: [],
  organizations: [],
  allocators: [],
  allocations: [],
  campaigns: [],
  campaign_members: [],
  agent_groups: [],
  customers: [],
  loan_cases: [],
  case_status_history: [],
  case_assignments: [],
  case_followups: [],
  calls: [],
  call_recordings: [],
  recording_access_logs: [],
  payments: [],
  payment_ledger: [],
  incentive_programs: [],
  targets: [],
  attendance: [],
  shifts: [],
  leave_requests: [],
  field_visits: [],
  cash_handovers: [],
  complaints: [],
  complaint_actions: [],
  notifications: [],
  enquiries: [],
  audit_logs: [],
  import_batches: [],
  case_ptp_commitments: [],
  customer_contacts: [],
  payment_receipts: [],
  reconciliation_batches: [],
  reconciliation_records: [],
  v2_works: [],
  v2_work_clients: [],
  v2_campaigns: [],
  v2_campaign_records: [],
  v2_agents: [],
  v2_agent_assignments: [],
  v2_call_logs: []
};

export const initializeDatabase = async () => {
  const isProduction = process.env.NODE_ENV === "production";
  const dbUrl = process.env.DATABASE_URL;
  const hasPgConfig = Boolean(dbUrl || process.env.PGHOST);

  const poolConfig = dbUrl
    ? {
        connectionString: dbUrl,
        ssl: getSslConfig(dbUrl),
        connectionTimeoutMillis: 20000,
        idleTimeoutMillis: 30000
      }
    : {
        host: process.env.PGHOST || "localhost",
        port: Number(process.env.PGPORT) || 5432,
        user: process.env.PGUSER || "postgres",
        password: process.env.PGPASSWORD || "postgres",
        database: process.env.PGDATABASE || "paymagic",
        ssl: getSslConfig(),
        connectionTimeoutMillis: 20000,
        idleTimeoutMillis: 30000
      };

  // 1. Strict Production Enforcement: PostgreSQL is the SOLE source of truth
  if (isProduction) {
    if (!hasPgConfig) {
      console.error("FATAL: PostgreSQL configuration (DATABASE_URL or PGHOST) is mandatory in production environment. Aborting startup.");
      throw new Error("FATAL: PostgreSQL configuration must be set in production environment.");
    }

    try {
      pool = new Pool(poolConfig);
      const client = await pool.connect();
      await client.query("SELECT 1");
      client.release();
      isPgActive = true;
      console.log("Connected to PostgreSQL Database engine in PRODUCTION. Running migrations...");
      await runMigrations(pool);
    } catch (err) {
      console.error("FATAL: Production PostgreSQL connection failed:", err.message);
      isPgActive = false;
      throw new Error(`Production database failure: Cannot connect to PostgreSQL: ${err.message}`);
    }
  } else if (hasPgConfig) {
    // 2. Non-Production Environments (development / test) with Neon cold-start retry
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        pool = new Pool(poolConfig);
        const client = await pool.connect();
        await client.query("SELECT 1");
        client.release();
        isPgActive = true;
        console.log("Connected to PostgreSQL Database engine (paymagic). Running automated schema migrations...");
        await runMigrations(pool);
        break;
      } catch (err) {
        if (attempt === 1) {
          console.warn("PostgreSQL cold-start retry in 1.5s:", err.message);
          await new Promise((r) => setTimeout(r, 1500));
        } else {
          console.warn("Notice: PostgreSQL server not currently reachable (" + err.message + "). Operating with high-integrity relational fallback store.");
          isPgActive = false;
        }
      }
    }
  } else {
    console.warn("Notice: PostgreSQL not configured. Operating with high-integrity relational fallback engine (Dev/Test mode).");
    isPgActive = false;
  }

  // Populate memory store with initial seed data
  console.log("Initializing PayMagic high-integrity relational store with seed data...");
  const seed = await createSeedData();
  memoryStore.roles = seed.roles;
  memoryStore.users = seed.users;
  memoryStore.employees = seed.employees;
  memoryStore.organizations = seed.organizations || [];
  memoryStore.allocators = seed.allocators || [];
  memoryStore.allocations = seed.allocations || [];
  memoryStore.campaigns = seed.campaigns || [];
  memoryStore.campaign_members = seed.campaignMembers || [];
  memoryStore.agent_groups = seed.agentGroups || [];
  memoryStore.payment_ledger = seed.paymentLedger || [];
  memoryStore.incentive_programs = seed.incentivePrograms || [];
  memoryStore.customers = seed.customers;
  memoryStore.loan_cases = seed.loanCases;
  memoryStore.case_status_history = seed.caseStatusHistory;
  memoryStore.calls = seed.calls;
  memoryStore.call_recordings = seed.callRecordings;
  memoryStore.recording_access_logs = seed.recordingAccessLogs || [];
  memoryStore.payments = seed.payments;
  memoryStore.complaints = seed.complaints;
  memoryStore.complaint_actions = seed.complaintActions || [];
  memoryStore.attendance = seed.attendance;
  memoryStore.field_visits = seed.fieldVisits;
  memoryStore.cash_handovers = seed.cashHandovers || [];
  memoryStore.enquiries = seed.enquiries;
  memoryStore.notifications = seed.notifications || [];
  memoryStore.allocation_sessions = seed.allocationSessions || [];
  memoryStore.sla_escalations = seed.slaEscalations || [];

  // Rebuild all O(1) in-memory indexes
  const indexStats = indexService.rebuild(memoryStore);

  console.log(`Initialized database with:
  - ${memoryStore.users.length} Users (${memoryStore.roles.map(r => r.id).join(", ")})
  - ${memoryStore.loan_cases.length} Loan Cases (~200 records)
  - ${memoryStore.case_status_history.length} Case Status Audit Entries
  - ${memoryStore.customers.length} Borrowers
  - Indexes: ${indexStats.indexedCases} cases, ${indexStats.indexedCustomers} customers, ${indexStats.indexedStatusGroups} status groups, ${indexStats.indexedEmployeeGroups} staff groups`);
};

/**
 * Universal Database Transaction Manager
 * Guarantees atomic execution for all state transitions
 */
export const transaction = async (callback) => {
  if (isPgActive && pool) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await callback(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  // In-Memory Transaction with Snapshot Isolation & Rollback
  const snapshot = JSON.stringify(memoryStore);
  try {
    const trxClient = {
      isMemory: true,
      store: memoryStore
    };
    const result = await callback(trxClient);
    return result;
  } catch (err) {
    // Rollback snapshot
    const restored = JSON.parse(snapshot);
    Object.keys(restored).forEach((key) => {
      if (Array.isArray(memoryStore[key])) {
        // Restore mutated properties on original objects so held references reflect rollback
        for (const item of memoryStore[key]) {
          if (item && item.id) {
            const snapItem = restored[key].find(r => r && r.id === item.id);
            if (snapItem) {
              Object.keys(item).forEach(k => {
                if (!(k in snapItem)) delete item[k];
              });
              Object.assign(item, snapItem);
            }
          }
        }
        memoryStore[key].length = 0;
        memoryStore[key].push(...restored[key]);
      } else {
        memoryStore[key] = restored[key];
      }
    });
    throw err;
  }
};

/**
 * CRITICAL RULE ENFORCEMENT:
 * Every case-status change must be recorded with employee ID, timestamp,
 * previous status and new status inside the SAME database transaction.
 * No code path may change status without it!
 */
export const updateCaseStatusWithHistory = async ({
  caseId,
  employeeId,
  newStatus,
  remarks = "",
  source = "System"
}) => {
  return await transaction(async (trx) => {
    // 1. Locate existing case via O(1) index or store
    const targetCase = indexService.getCase(caseId) || memoryStore.loan_cases.find((c) => c.id === caseId);
    if (!targetCase) {
      throw new Error(`Loan case with ID '${caseId}' not found.`);
    }

    const previousStatus = targetCase.status;
    if (previousStatus === newStatus) {
      return { case: targetCase, historyEntry: null, changed: false };
    }

    const now = new Date().toISOString();

    // 2. Mutate case status
    targetCase.status = newStatus;
    targetCase.updated_at = now;

    // Adjust specific status side-effects per business rules:
    // Rule 9 & 10: Fully Paid zeroes outstanding amount. Closed does NOT automatically mean Fully Paid (preserves balance).
    if (newStatus === "Fully Paid") {
      targetCase.outstanding_amount = 0;
    } else if (newStatus === "Closed") {
      targetCase.is_closed = true;
      targetCase.closed_at = now;
      targetCase.closed_by = employeeId;
    } else if (newStatus === "Field Visit") {
      targetCase.is_field_visit_required = true;
    }

    // 3. Atomically write audit row to case_status_history
    const historyEntry = {
      id: `csh_${uuidv4()}`,
      case_id: caseId,
      employee_id: employeeId,
      previous_status: previousStatus,
      new_status: newStatus,
      source: source || "System",
      remarks: remarks || `Status transition from ${previousStatus} to ${newStatus}`,
      created_at: now
    };

    memoryStore.case_status_history.unshift(historyEntry);

    // If PostgreSQL transaction is active, persist directly to PostgreSQL
    if (!trx.isMemory && trx.query) {
      await trx.query(
        `UPDATE loan_cases 
         SET status = $1, outstanding_amount = $2, updated_at = $3 
         WHERE id = $4`,
        [targetCase.status, targetCase.outstanding_amount, targetCase.updated_at, caseId]
      );
      await trx.query(
        `INSERT INTO case_status_history (id, case_id, employee_id, previous_status, new_status, source, remarks, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [historyEntry.id, historyEntry.case_id, historyEntry.employee_id, historyEntry.previous_status, historyEntry.new_status, historyEntry.source, historyEntry.remarks, historyEntry.created_at]
      );
    }

    // 4. Update in-memory index
    indexService.updateCaseStatus(targetCase, previousStatus, newStatus);

    // 5. Invalidate relevant caches automatically
    cacheService.delPattern("cases:*");
    cacheService.delPattern("dashboard:*");
    cacheService.delPattern("recovery:*");
    cacheService.delPattern("allocation:*");

    // 6. Return updated result
    return {
      case: { ...targetCase },
      historyEntry: { ...historyEntry },
      changed: true
    };
  });
};

/**
 * Universal Database Query Interface
 * Backed by active PostgreSQL connection pool.
 * In production, throws error if pool is uninitialized.
 */
export const query = async (text, params) => {
  if (isPgActive && pool) {
    return await pool.query(text, params);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Database pool is not initialized in production environment.");
  }
  throw new Error("PostgreSQL query executed while database pool is not active.");
};

export const db = {
  isPgActive: () => isPgActive,
  get isConfigured() {
    return isPgActive;
  },
  getPool: () => pool,
  query,
  transaction,
  updateCaseStatusWithHistory,
  store: memoryStore,
  indexService,
  cacheService
};

export default db;
