import { v4 as uuidv4 } from "uuid";
import bcrypt from "bcryptjs";
import * as XLSX from "xlsx";
import db, { memoryStore } from "../config/db.js";
import { cacheService } from "../services/cacheService.js";

function ensureMemoryStore() {
  if (!memoryStore.works) memoryStore.works = [];
  if (!memoryStore.work_clients) memoryStore.work_clients = [];
  if (!memoryStore.campaigns) memoryStore.campaigns = [];
  if (!memoryStore.campaign_records) memoryStore.campaign_records = [];
  if (!memoryStore.agents) memoryStore.agents = [];
  if (!memoryStore.agent_assignments) memoryStore.agent_assignments = [];
  if (!memoryStore.call_logs) memoryStore.call_logs = [];
}

function parseJsonField(val, fallback) {
  if (val == null) return fallback;
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val;
}

// ── 1. WORKS & HISTORY ─────────────────────────────────────────────────────
export const getWorks = async (req, res) => {
  try {
    ensureMemoryStore();
    const supervisorId = req.user?.id || "usr_supervisor";
    const cacheKey = `supervisor:works:${supervisorId}`;
    const cached = cacheService.get(cacheKey);
    if (cached) {
      return res.status(200).json({ success: true, data: cached, cached: true });
    }
    let works = [];

    if (db.isPgActive()) {
      const result = await db.query(
        `SELECT w.*,
          (SELECT COUNT(*)::int FROM work_clients c WHERE c.work_id = w.id) AS client_count,
          (SELECT COUNT(*)::int FROM campaigns cmp WHERE cmp.work_id = w.id) AS campaign_count,
          (SELECT COUNT(*)::int FROM campaign_records r
            JOIN campaigns cmp ON cmp.id = r.campaign_id
            WHERE cmp.work_id = w.id) AS total_records,
          (SELECT COUNT(*)::int FROM campaign_records r
            JOIN campaigns cmp ON cmp.id = r.campaign_id
            WHERE cmp.work_id = w.id AND r.status = 'PROCEEDED') AS proceeded_records
        FROM works w
        WHERE w.supervisor_id = $1 OR w.supervisor_id IS NULL
        ORDER BY w.created_at DESC`,
        [supervisorId]
      );
      works = result.rows.map((w) => ({
        ...w,
        is_history_eligible: Number(w.total_records) > 0 && Number(w.proceeded_records) >= Number(w.total_records)
      }));
    } else {
      works = memoryStore.works
        .filter((w) => !w.supervisor_id || w.supervisor_id === supervisorId)
        .map((w) => {
          const clients = memoryStore.work_clients.filter((c) => c.work_id === w.id);
          const campaigns = memoryStore.campaigns.filter((cmp) => cmp.work_id === w.id);
          const campIds = new Set(campaigns.map((c) => c.id));
          const records = memoryStore.campaign_records.filter((r) => campIds.has(r.campaign_id));
          const proceeded = records.filter((r) => r.status === "PROCEEDED").length;
          return {
            ...w,
            client_count: clients.length,
            campaign_count: campaigns.length,
            total_records: records.length,
            proceeded_records: proceeded,
            is_history_eligible: records.length > 0 && proceeded >= records.length
          };
        });
    }

    const historyWorks = works.filter((w) => w.is_history_eligible);
    const payload = { works, historyWorks };
    cacheService.set(cacheKey, payload, 60);
    return res.status(200).json({ success: true, data: payload });
  } catch (err) {
    console.error("Supervisor getWorks error:", err);
    return res.status(500).json({ success: false, message: "Failed to load works." });
  }
};

export const createWork = async (req, res) => {
  try {
    ensureMemoryStore();
    const { name, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Work name is required (e.g. November 2026)." });
    }

    const work = {
      id: `work_${uuidv4()}`,
      name: name.trim(),
      description: (description || "").trim(),
      supervisor_id: req.user?.id || "usr_supervisor",
      created_by: req.user?.fullName || req.user?.email || "Supervisor",
      created_at: new Date().toISOString(),
      client_count: 0,
      campaign_count: 0,
      total_records: 0,
      proceeded_records: 0,
      is_history_eligible: false
    };

    if (db.isPgActive()) {
      await db.query(
        `INSERT INTO works (id, name, description, supervisor_id, created_by) VALUES ($1, $2, $3, $4, $5)`,
        [work.id, work.name, work.description, work.supervisor_id, work.created_by]
      );
    }
    memoryStore.works.unshift(work);
    cacheService.delPattern("supervisor:*");

    return res.status(201).json({ success: true, message: "Work created successfully.", data: work });
  } catch (err) {
    console.error("Supervisor createWork error:", err);
    return res.status(500).json({ success: false, message: "Failed to create work." });
  }
};

// ── 2. WORK CLIENTS ────────────────────────────────────────────────────────
export const getWorkClients = async (req, res) => {
  try {
    ensureMemoryStore();
    const { workId } = req.params;
    let work = null;
    let clients = [];

    if (db.isPgActive()) {
      const wRes = await db.query(`SELECT * FROM works WHERE id = $1`, [workId]);
      if (wRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Work not found." });
      }
      work = wRes.rows[0];

      const cRes = await db.query(
        `SELECT c.*,
          (SELECT COUNT(*)::int FROM campaigns cmp WHERE cmp.client_id = c.id) AS campaign_count
        FROM work_clients c
        WHERE c.work_id = $1
        ORDER BY c.created_at DESC`,
        [workId]
      );
      clients = cRes.rows.map((c) => ({
        ...c,
        caller_ids: parseJsonField(c.caller_ids, ["+91 70381 55166"])
      }));
    } else {
      work = memoryStore.works.find((w) => w.id === workId);
      if (!work) return res.status(404).json({ success: false, message: "Work not found." });
      clients = memoryStore.work_clients
        .filter((c) => c.work_id === workId)
        .map((c) => ({
          ...c,
          campaign_count: memoryStore.campaigns.filter((cmp) => cmp.client_id === c.id).length
        }));
    }

    return res.status(200).json({ success: true, data: { work, clients } });
  } catch (err) {
    console.error("Supervisor getWorkClients error:", err);
    return res.status(500).json({ success: false, message: "Failed to load work clients." });
  }
};

export const createWorkClient = async (req, res) => {
  try {
    ensureMemoryStore();
    const { workId } = req.params;
    const { name, callerIds } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Client name is required." });
    }

    const client = {
      id: `cli_${uuidv4()}`,
      work_id: workId,
      name: name.trim(),
      caller_ids: Array.isArray(callerIds) && callerIds.length > 0 ? callerIds : ["+91 70381 55166"],
      campaign_count: 0,
      created_at: new Date().toISOString()
    };

    if (db.isPgActive()) {
      await db.query(
        `INSERT INTO work_clients (id, work_id, name, caller_ids) VALUES ($1, $2, $3, $4::jsonb)`,
        [client.id, client.work_id, client.name, JSON.stringify(client.caller_ids)]
      );
    }
    memoryStore.work_clients.unshift(client);
    cacheService.delPattern("supervisor:*");

    return res.status(201).json({ success: true, message: "Client added to work.", data: client });
  } catch (err) {
    console.error("Supervisor createWorkClient error:", err);
    return res.status(500).json({ success: false, message: "Failed to create client." });
  }
};

export const addClientCallerId = async (req, res) => {
  try {
    ensureMemoryStore();
    const { clientId } = req.params;
    const { addNumber } = req.body;
    const cleanNum = (addNumber || "").trim();
    if (!cleanNum) {
      return res.status(400).json({ success: false, message: "Phone number is required." });
    }

    let updatedIds = [cleanNum];
    if (db.isPgActive()) {
      const existing = await db.query(`SELECT caller_ids FROM work_clients WHERE id = $1`, [clientId]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Client not found." });
      }
      const current = parseJsonField(existing.rows[0].caller_ids, []);
      updatedIds = current.includes(cleanNum) ? current : [...current, cleanNum];
      await db.query(`UPDATE work_clients SET caller_ids = $1::jsonb WHERE id = $2`, [
        JSON.stringify(updatedIds),
        clientId
      ]);
    } else {
      const idx = memoryStore.work_clients.findIndex((c) => c.id === clientId);
      if (idx !== -1) {
        const current = memoryStore.work_clients[idx].caller_ids || [];
        updatedIds = current.includes(cleanNum) ? current : [...current, cleanNum];
        memoryStore.work_clients[idx].caller_ids = updatedIds;
      }
    }

    cacheService.delPattern("supervisor:*");
    return res.status(200).json({ success: true, data: { callerIds: updatedIds } });
  } catch (err) {
    console.error("Supervisor addClientCallerId error:", err);
    return res.status(500).json({ success: false, message: "Failed to add caller ID." });
  }
};

// ── 3. CLIENT CAMPAIGNS & IMMUTABLE FILE UPLOAD ────────────────────────────
export const getClientCampaigns = async (req, res) => {
  try {
    ensureMemoryStore();
    const { clientId } = req.params;
    let client = null;
    let work = null;
    let campaigns = [];

    if (db.isPgActive()) {
      const cRes = await db.query(`SELECT * FROM work_clients WHERE id = $1`, [clientId]);
      if (cRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Client not found." });
      }
      client = {
        ...cRes.rows[0],
        caller_ids: parseJsonField(cRes.rows[0].caller_ids, ["+91 70381 55166"])
      };

      const wRes = await db.query(`SELECT * FROM works WHERE id = $1`, [client.work_id]);
      work = wRes.rows[0] || null;

      const cmpRes = await db.query(
        `SELECT cmp.*,
          (SELECT COUNT(*)::int FROM campaign_records r WHERE r.campaign_id = cmp.id AND r.status = 'PROCEEDED') AS proceeded_records,
          (SELECT COUNT(*)::int FROM campaign_records r WHERE r.campaign_id = cmp.id AND r.assigned_agent_id IS NOT NULL) AS assigned_records
        FROM campaigns cmp
        WHERE cmp.client_id = $1
        ORDER BY cmp.created_at DESC`,
        [clientId]
      );
      campaigns = cmpRes.rows.map((cmp) => ({
        ...cmp,
        working_days: parseJsonField(cmp.working_days, []),
        caller_ids: parseJsonField(cmp.caller_ids, []),
        file_columns: parseJsonField(cmp.file_columns, [])
      }));
    } else {
      client = memoryStore.work_clients.find((c) => c.id === clientId);
      if (!client) return res.status(404).json({ success: false, message: "Client not found." });
      work = memoryStore.works.find((w) => w.id === client.work_id) || null;
      campaigns = memoryStore.campaigns
        .filter((cmp) => cmp.client_id === clientId)
        .map((cmp) => {
          const recs = memoryStore.campaign_records.filter((r) => r.campaign_id === cmp.id);
          return {
            ...cmp,
            proceeded_records: recs.filter((r) => r.status === "PROCEEDED").length,
            assigned_records: recs.filter((r) => r.assigned_agent_id).length
          };
        });
    }

    return res.status(200).json({ success: true, data: { work, client, campaigns } });
  } catch (err) {
    console.error("Supervisor getClientCampaigns error:", err);
    return res.status(500).json({ success: false, message: "Failed to load client campaigns." });
  }
};

export const getLastCampaignSettings = async (req, res) => {
  try {
    ensureMemoryStore();
    const { clientId } = req.params;
    const supervisorId = req.user?.id || "usr_supervisor";
    let lastCmp = null;

    if (db.isPgActive()) {
      const clientRes = await db.query(
        `SELECT * FROM campaigns WHERE client_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [clientId]
      );
      if (clientRes.rows.length > 0) {
        lastCmp = clientRes.rows[0];
      } else {
        const supRes = await db.query(
          `SELECT cmp.* FROM campaigns cmp
           JOIN works w ON w.id = cmp.work_id
           WHERE w.supervisor_id = $1 OR w.supervisor_id IS NULL
           ORDER BY cmp.created_at DESC LIMIT 1`,
          [supervisorId]
        );
        lastCmp = supRes.rows[0] || null;
      }
    } else {
      lastCmp =
        memoryStore.campaigns.find((c) => c.client_id === clientId) ||
        memoryStore.campaigns[0] ||
        null;
    }

    if (!lastCmp) {
      return res.status(404).json({
        success: false,
        message: "No previous campaign settings found in database."
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        sourceCampaignName: lastCmp.name,
        category: lastCmp.category,
        workingDays: parseJsonField(lastCmp.working_days, ["MON", "TUE", "WED", "THU", "FRI", "SAT"]),
        ringTimeSeconds: lastCmp.ring_time_seconds != null ? String(lastCmp.ring_time_seconds) : "30",
        ratio: lastCmp.ratio != null ? String(lastCmp.ratio) : "",
        autoDisposeWrapupTime: lastCmp.auto_dispose_wrapup_time != null ? String(lastCmp.auto_dispose_wrapup_time) : "15",
        callerIds: parseJsonField(lastCmp.caller_ids, []),
        enableAutochurn: Boolean(lastCmp.enable_autochurn),
        enableIntensity: Boolean(lastCmp.enable_intensity)
      }
    });
  } catch (err) {
    console.error("Supervisor getLastCampaignSettings error:", err);
    return res.status(500).json({ success: false, message: "Failed to load last campaign settings." });
  }
};

export const createClientCampaign = async (req, res) => {
  try {
    ensureMemoryStore();
    const { clientId } = req.params;

    const name = (req.body.name || "").trim();
    const category = (req.body.category || "").trim().toUpperCase();
    const workingDays = parseJsonField(req.body.workingDays, []);
    const ringTimeSeconds = req.body.ringTimeSeconds ? Number(req.body.ringTimeSeconds) : null;
    const ratio = req.body.ratio ? String(req.body.ratio) : "";
    const autoDisposeWrapupTime =
      req.body.autoDisposeWrapupTime !== undefined && req.body.autoDisposeWrapupTime !== ""
        ? Number(req.body.autoDisposeWrapupTime)
        : null;
    const callerIds = parseJsonField(req.body.callerIds, []);
    const enableAutochurn = req.body.enableAutochurn === true || req.body.enableAutochurn === "true";
    const enableIntensity = req.body.enableIntensity === true || req.body.enableIntensity === "true";
    const loanColumn = (req.body.loanColumn || "").trim();

    if (!name) return res.status(400).json({ success: false, message: "Campaign Name is required." });
    if (!["PREDICTIVE", "MANUAL", "INBOUND"].includes(category)) {
      return res.status(400).json({ success: false, message: "Valid Campaign Type (PREDICTIVE, MANUAL, INBOUND) is required." });
    }
    if (!Array.isArray(workingDays) || workingDays.length === 0) {
      return res.status(400).json({ success: false, message: "Please select at least one Working Day." });
    }

    // Parse uploaded Excel/CSV file (or pre-parsed JSON fallback if sent without multipart)
    let fileName = "";
    let parsedRows = [];
    let fileColumns = [];

    if (req.file) {
      fileName = req.file.originalname;
      const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        return res.status(400).json({ success: false, message: "Uploaded file contains no sheets." });
      }
      const sheet = workbook.Sheets[firstSheet];
      parsedRows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      if (parsedRows.length === 0) {
        return res.status(400).json({ success: false, message: "Uploaded file contains 0 records." });
      }
      fileColumns = Object.keys(parsedRows[0]);
    } else if (req.body.parsedRows) {
      fileName = req.body.fileName || "uploaded_file.xlsx";
      parsedRows = parseJsonField(req.body.parsedRows, []);
      fileColumns = parsedRows.length > 0 ? Object.keys(parsedRows[0]) : [];
    } else {
      return res.status(400).json({ success: false, message: "Campaign data file (.xlsx, .xls, .csv) is required." });
    }

    // Loan/Account Number column is mandatory — it drives cross-campaign duplicate detection
    if (!loanColumn) {
      return res.status(400).json({ success: false, message: "Please select the Loan Number column from the uploaded file." });
    }
    if (fileColumns.length > 0 && !fileColumns.includes(loanColumn)) {
      return res.status(400).json({ success: false, message: `Loan Number column "${loanColumn}" was not found in the uploaded file.` });
    }

    // Lookup client & work
    let client = null;
    if (db.isPgActive()) {
      const cRes = await db.query(`SELECT * FROM work_clients WHERE id = $1`, [clientId]);
      if (cRes.rows.length === 0) return res.status(404).json({ success: false, message: "Client not found." });
      client = cRes.rows[0];
    } else {
      client = memoryStore.work_clients.find((c) => c.id === clientId);
      if (!client) return res.status(404).json({ success: false, message: "Client not found." });
    }

    const campaignId = `cmp_${uuidv4()}`;
    const campaign = {
      id: campaignId,
      work_id: client.work_id,
      client_id: clientId,
      name,
      category,
      working_days: workingDays,
      ring_time_seconds: ringTimeSeconds,
      ratio,
      auto_dispose_wrapup_time: autoDisposeWrapupTime,
      caller_ids: callerIds,
      enable_autochurn: enableAutochurn,
      enable_intensity: enableIntensity,
      file_name: fileName,
      file_columns: fileColumns,
      loan_column: loanColumn,
      is_file_locked: true,
      total_records: parsedRows.length,
      proceeded_records: 0,
      assigned_records: 0,
      created_at: new Date().toISOString()
    };

    const records = parsedRows.map((row, idx) => ({
      id: `rec_${uuidv4()}`,
      campaign_id: campaignId,
      row_index: idx + 1,
      row_data: row,
      status: "PENDING",
      assigned_agent_id: null,
      proceeded_at: null,
      disposition: null,
      created_at: new Date().toISOString()
    }));

    if (db.isPgActive()) {
      await db.query(
        `INSERT INTO campaigns (
          id, work_id, client_id, name, category, working_days, ring_time_seconds,
          ratio, auto_dispose_wrapup_time, caller_ids, enable_autochurn, enable_intensity,
          file_name, file_columns, loan_column, is_file_locked, total_records
        ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10::jsonb,$11,$12,$13,$14::jsonb,$15,TRUE,$16)`,
        [
          campaign.id, campaign.work_id, campaign.client_id, campaign.name, campaign.category,
          JSON.stringify(campaign.working_days), campaign.ring_time_seconds, campaign.ratio,
          campaign.auto_dispose_wrapup_time, JSON.stringify(campaign.caller_ids),
          campaign.enable_autochurn, campaign.enable_intensity, campaign.file_name,
          JSON.stringify(campaign.file_columns), campaign.loan_column, campaign.total_records
        ]
      );

      // Chunked multi-row batch insert for immutable records
      const CHUNK_SIZE = 50;
      for (let i = 0; i < records.length; i += CHUNK_SIZE) {
        const chunk = records.slice(i, i + CHUNK_SIZE);
        const values = [];
        const placeholders = chunk.map((rec, idx) => {
          const base = idx * 4;
          values.push(rec.id, rec.campaign_id, rec.row_index, JSON.stringify(rec.row_data));
          return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}::jsonb, 'PENDING')`;
        });
        await db.query(
          `INSERT INTO campaign_records (id, campaign_id, row_index, row_data, status) VALUES ${placeholders.join(", ")}`,
          values
        );
      }
    }

    memoryStore.campaigns.unshift(campaign);
    memoryStore.campaign_records.push(...records);
    cacheService.delPattern("supervisor:*");

    return res.status(201).json({
      success: true,
      message: `Campaign created with ${records.length} immutable records.`,
      data: campaign
    });
  } catch (err) {
    console.error("Supervisor createClientCampaign error:", err);
    return res.status(500).json({ success: false, message: err.message || "Failed to create campaign." });
  }
};

export const updateClientCampaign = async (req, res) => {
  try {
    ensureMemoryStore();
    const { campaignId } = req.params;
    const name = (req.body.name || "").trim();
    const category = (req.body.category || "").trim().toUpperCase();
    const workingDays = parseJsonField(req.body.workingDays, []);
    const ringTimeSeconds = req.body.ringTimeSeconds ? Number(req.body.ringTimeSeconds) : null;
    const ratio = req.body.ratio ? String(req.body.ratio) : "";
    const autoDisposeWrapupTime =
      req.body.autoDisposeWrapupTime !== undefined && req.body.autoDisposeWrapupTime !== ""
        ? Number(req.body.autoDisposeWrapupTime)
        : null;
    const callerIds = parseJsonField(req.body.callerIds, []);
    const enableAutochurn = req.body.enableAutochurn === true || req.body.enableAutochurn === "true";
    const enableIntensity = req.body.enableIntensity === true || req.body.enableIntensity === "true";

    if (!name) return res.status(400).json({ success: false, message: "Campaign Name is required." });
    if (!["PREDICTIVE", "MANUAL", "INBOUND"].includes(category)) {
      return res.status(400).json({ success: false, message: "Valid Campaign Type is required." });
    }
    if (!Array.isArray(workingDays) || workingDays.length === 0) {
      return res.status(400).json({ success: false, message: "Please select at least one Working Day." });
    }

    let updated = null;
    if (db.isPgActive()) {
      const result = await db.query(
        `UPDATE campaigns SET
          name = $1,
          category = $2,
          working_days = $3::jsonb,
          ring_time_seconds = $4,
          ratio = $5,
          auto_dispose_wrapup_time = $6,
          caller_ids = $7::jsonb,
          enable_autochurn = $8,
          enable_intensity = $9
        WHERE id = $10
        RETURNING *`,
        [
          name, category, JSON.stringify(workingDays), ringTimeSeconds,
          ratio, autoDisposeWrapupTime, JSON.stringify(callerIds),
          enableAutochurn, enableIntensity, campaignId
        ]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Campaign not found." });
      }
      const raw = result.rows[0];
      updated = {
        ...raw,
        working_days: parseJsonField(raw.working_days, []),
        caller_ids: parseJsonField(raw.caller_ids, []),
        file_columns: parseJsonField(raw.file_columns, [])
      };
    }

    const idx = memoryStore.campaigns.findIndex((c) => c.id === campaignId);
    if (idx !== -1) {
      memoryStore.campaigns[idx] = {
        ...memoryStore.campaigns[idx],
        name,
        category,
        working_days: workingDays,
        ring_time_seconds: ringTimeSeconds,
        ratio,
        auto_dispose_wrapup_time: autoDisposeWrapupTime,
        caller_ids: callerIds,
        enable_autochurn: enableAutochurn,
        enable_intensity: enableIntensity
      };
      if (!updated) updated = memoryStore.campaigns[idx];
    }

    if (!updated) {
      return res.status(404).json({ success: false, message: "Campaign not found." });
    }

    cacheService.delPattern("supervisor:*");
    return res.status(200).json({
      success: true,
      message: "Campaign settings updated (uploaded file remains locked).",
      data: updated
    });
  } catch (err) {
    console.error("Supervisor updateClientCampaign error:", err);
    return res.status(500).json({ success: false, message: "Failed to update campaign." });
  }
};

export const getStaticCampaignSetting = async (req, res) => {
  try {
    ensureMemoryStore();
    const supervisorId = req.user?.id || "usr_supervisor";
    let setting = null;

    if (db.isPgActive()) {
      const result = await db.query(
        `SELECT static_campaign_setting FROM supervisor_settings WHERE supervisor_id = $1`,
        [supervisorId]
      );
      if (result.rows.length > 0) {
        setting = parseJsonField(result.rows[0].static_campaign_setting, null);
      }
    } else {
      setting = memoryStore.supervisor_settings?.[supervisorId] || null;
    }

    if (!setting || !setting.category) {
      return res.status(404).json({
        success: false,
        message: "No static campaign setting saved yet. Configure fields and click 'Save as Static Setting'."
      });
    }

    return res.status(200).json({ success: true, data: setting });
  } catch (err) {
    console.error("Supervisor getStaticCampaignSetting error:", err);
    return res.status(500).json({ success: false, message: "Failed to load static campaign setting." });
  }
};

export const saveStaticCampaignSetting = async (req, res) => {
  try {
    ensureMemoryStore();
    const supervisorId = req.user?.id || "usr_supervisor";
    const setting = {
      category: (req.body.category || "").trim().toUpperCase(),
      workingDays: Array.isArray(req.body.workingDays) ? req.body.workingDays : ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
      ringTimeSeconds: req.body.ringTimeSeconds != null ? String(req.body.ringTimeSeconds) : "30",
      ratio: req.body.ratio != null ? String(req.body.ratio) : "",
      autoDisposeWrapupTime: req.body.autoDisposeWrapupTime != null ? String(req.body.autoDisposeWrapupTime) : "15",
      callerIds: Array.isArray(req.body.callerIds) ? req.body.callerIds : [],
      enableAutochurn: Boolean(req.body.enableAutochurn),
      enableIntensity: Boolean(req.body.enableIntensity)
    };

    if (!["PREDICTIVE", "MANUAL", "INBOUND"].includes(setting.category)) {
      return res.status(400).json({ success: false, message: "Select a valid Campaign Type before saving static setting." });
    }

    if (db.isPgActive()) {
      await db.query(
        `INSERT INTO supervisor_settings (supervisor_id, static_campaign_setting, updated_at)
         VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP)
         ON CONFLICT (supervisor_id) DO UPDATE SET
           static_campaign_setting = EXCLUDED.static_campaign_setting,
           updated_at = CURRENT_TIMESTAMP`,
        [supervisorId, JSON.stringify(setting)]
      );
    }

    if (!memoryStore.supervisor_settings) memoryStore.supervisor_settings = {};
    memoryStore.supervisor_settings[supervisorId] = setting;

    return res.status(200).json({
      success: true,
      message: "Static campaign setting saved in database.",
      data: setting
    });
  } catch (err) {
    console.error("Supervisor saveStaticCampaignSetting error:", err);
    return res.status(500).json({ success: false, message: "Failed to save static campaign setting." });
  }
};

function detectLoanNumberColumn(columns = []) {
  if (!Array.isArray(columns)) return null;
  const exact = columns.find((c) => /loan.*(no|num|id|acc)|^lan$|account.*no/i.test(String(c)));
  if (exact) return exact;
  return columns.find((c) => /loan/i.test(String(c))) || null;
}

function normalizeLoanValue(val) {
  if (val == null) return "";
  return String(val).trim().toUpperCase();
}

async function annotateRecordsWithDuplicates(campaign, currentRecords, requestedColumn = "") {
  const campaignId = campaign.id;
  const fileColumns = Array.isArray(campaign.file_columns) ? campaign.file_columns : [];
  const autoDetectedColumn = detectLoanNumberColumn(fileColumns);
  let matchColumn = campaign.loan_column || autoDetectedColumn;
  if (requestedColumn) {
    if (!fileColumns.includes(requestedColumn)) {
      const err = new Error(`Column "${requestedColumn}" does not exist in this campaign file.`);
      err.statusCode = 400;
      throw err;
    }
    matchColumn = requestedColumn;
  }

  const previousMatchMap = new Map();
  const registerPrevious = (value, info) => {
    const key = normalizeLoanValue(value);
    if (key && !previousMatchMap.has(key)) previousMatchMap.set(key, info);
  };
  const extractPreviousValue = (rowData, prevCampaign) => {
    if (requestedColumn) {
      return normalizeLoanValue(rowData?.[requestedColumn]);
    }
    const prevCols = prevCampaign?.file_columns || [];
    const prevLoanCol = prevCampaign?.loan_column || detectLoanNumberColumn(prevCols);
    return prevLoanCol ? normalizeLoanValue(rowData?.[prevLoanCol]) : "";
  };

  if (matchColumn) {
    if (db.isPgActive()) {
      const workRes = await db.query(`SELECT created_at FROM works WHERE id = $1`, [campaign.work_id]);
      const workCreatedAt = workRes.rows[0]?.created_at || null;

      const prevRes = await db.query(
        `SELECT r.id AS record_id, r.campaign_id, r.row_index, r.row_data, r.status,
                r.created_at AS record_created_at,
                cmp.name AS campaign_name, cmp.created_at AS campaign_created_at,
                cmp.file_columns, cmp.loan_column, cmp.work_id,
                w.created_at AS work_created_at
         FROM campaign_records r
         JOIN campaigns cmp ON cmp.id = r.campaign_id
         LEFT JOIN works w ON w.id = cmp.work_id
         WHERE r.campaign_id <> $1
           AND (
             cmp.work_id = $2
             OR ($3::timestamp IS NOT NULL AND w.created_at IS NOT NULL AND w.created_at <= $3)
             OR ($3::timestamp IS NULL AND cmp.created_at <= $4)
           )
         ORDER BY COALESCE(w.created_at, cmp.created_at) DESC, cmp.created_at DESC, r.row_index ASC`,
        [campaignId, campaign.work_id, workCreatedAt, campaign.created_at]
      );
      prevRes.rows.forEach((row) => {
        const data = parseJsonField(row.row_data, {});
        const prevCols = parseJsonField(row.file_columns, []);
        const val = extractPreviousValue(data, { file_columns: prevCols, loan_column: row.loan_column });
        if (val) {
          registerPrevious(val, {
            record_id: row.record_id,
            campaign_id: row.campaign_id,
            campaign_name: row.campaign_name,
            campaign_created_at: row.campaign_created_at,
            work_id: row.work_id,
            work_created_at: row.work_created_at,
            row_index: row.row_index,
            row_data: data,
            status: row.status,
            created_at: row.record_created_at,
            file_columns: prevCols,
            loan_column: row.loan_column || null
          });
        }
      });
    } else {
      const workMap = new Map((memoryStore.works || []).map((w) => [w.id, w]));
      const currentWork = workMap.get(campaign.work_id);
      const workCreatedMs = currentWork?.created_at ? new Date(currentWork.created_at).getTime() : null;
      const campaignCreatedMs = new Date(campaign.created_at).getTime();

      const inDuplicateScope = (c) => {
        if (c.id === campaignId) return false;
        if (c.work_id === campaign.work_id) return true;
        if (workCreatedMs != null) {
          const prevWork = workMap.get(c.work_id);
          return Boolean(prevWork?.created_at) && new Date(prevWork.created_at).getTime() <= workCreatedMs;
        }
        return new Date(c.created_at).getTime() <= campaignCreatedMs;
      };
      const scopeTime = (c) => {
        const w = workMap.get(c.work_id);
        return new Date(w?.created_at || c.created_at).getTime();
      };

      const prevCampaigns = memoryStore.campaigns
        .filter(inDuplicateScope)
        .sort((a, b) => scopeTime(b) - scopeTime(a) || new Date(b.created_at) - new Date(a.created_at));
      prevCampaigns.forEach((prevCmp) => {
        memoryStore.campaign_records
          .filter((r) => r.campaign_id === prevCmp.id)
          .forEach((r) => {
            const val = extractPreviousValue(r.row_data, prevCmp);
            if (val) {
              const prevWork = workMap.get(prevCmp.work_id);
              registerPrevious(val, {
                record_id: r.id,
                campaign_id: prevCmp.id,
                campaign_name: prevCmp.name,
                campaign_created_at: prevCmp.created_at,
                work_id: prevCmp.work_id,
                work_created_at: prevWork?.created_at || null,
                row_index: r.row_index,
                row_data: r.row_data,
                status: r.status,
                created_at: r.created_at || r.proceeded_at || null,
                file_columns: prevCmp.file_columns || [],
                loan_column: prevCmp.loan_column || null
              });
            }
          });
      });
    }
  }

  let duplicateCount = 0;
  const records = currentRecords.map((rec) => {
    const key = matchColumn ? normalizeLoanValue(rec.row_data?.[matchColumn]) : "";
    const previousMatch = key ? previousMatchMap.get(key) || null : null;
    const isDuplicate = Boolean(previousMatch);
    if (isDuplicate) duplicateCount += 1;
    return { ...rec, is_duplicate: isDuplicate, previous_match: previousMatch };
  });

  return { matchColumn, autoDetectedColumn, duplicateCount, records };
}

export const getCampaignViewFile = async (req, res) => {
  try {
    ensureMemoryStore();
    const { campaignId } = req.params;
    const requestedColumn = typeof req.query.column === "string" ? req.query.column.trim() : "";
    let campaign = null;
    let currentRecords = [];

    if (db.isPgActive()) {
      const cmpRes = await db.query(`SELECT * FROM campaigns WHERE id = $1`, [campaignId]);
      if (cmpRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Campaign not found." });
      }
      const raw = cmpRes.rows[0];
      campaign = {
        ...raw,
        working_days: parseJsonField(raw.working_days, []),
        caller_ids: parseJsonField(raw.caller_ids, []),
        file_columns: parseJsonField(raw.file_columns, [])
      };

      const recRes = await db.query(
        `SELECT * FROM campaign_records WHERE campaign_id = $1 ORDER BY row_index ASC`,
        [campaignId]
      );
      currentRecords = recRes.rows.map((r) => ({
        ...r,
        row_data: parseJsonField(r.row_data, {})
      }));
    } else {
      const cmpIdx = memoryStore.campaigns.findIndex((c) => c.id === campaignId);
      if (cmpIdx === -1) return res.status(404).json({ success: false, message: "Campaign not found." });
      campaign = memoryStore.campaigns[cmpIdx];

      currentRecords = memoryStore.campaign_records
        .filter((r) => r.campaign_id === campaignId)
        .sort((a, b) => a.row_index - b.row_index);
    }

    let analysis;
    try {
      analysis = await annotateRecordsWithDuplicates(campaign, currentRecords, requestedColumn);
    } catch (colErr) {
      if (colErr.statusCode === 400) {
        return res.status(400).json({ success: false, message: colErr.message });
      }
      throw colErr;
    }

    return res.status(200).json({
      success: true,
      data: {
        campaign,
        matchColumn: analysis.matchColumn,
        autoDetectedColumn: analysis.autoDetectedColumn,
        totalRecords: currentRecords.length,
        duplicateCount: analysis.duplicateCount,
        newRecordsCount: currentRecords.length - analysis.duplicateCount,
        records: analysis.records
      }
    });
  } catch (err) {
    console.error("Supervisor getCampaignViewFile error:", err);
    return res.status(500).json({ success: false, message: "Failed to load filtered campaign file." });
  }
};

// ── 4. CAMPAIGN DETAILS & RECORD/COLUMN ASSIGNMENT ─────────────────────────
export const getCampaignDetails = async (req, res) => {
  try {
    ensureMemoryStore();
    const { campaignId } = req.params;
    let campaign = null;
    let records = [];
    let assignments = [];

    if (db.isPgActive()) {
      const cmpRes = await db.query(`SELECT * FROM campaigns WHERE id = $1`, [campaignId]);
      if (cmpRes.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Campaign not found." });
      }
      const raw = cmpRes.rows[0];
      campaign = {
        ...raw,
        working_days: parseJsonField(raw.working_days, []),
        caller_ids: parseJsonField(raw.caller_ids, []),
        file_columns: parseJsonField(raw.file_columns, [])
      };

      const recRes = await db.query(
        `SELECT * FROM campaign_records WHERE campaign_id = $1 ORDER BY row_index ASC`,
        [campaignId]
      );
      records = recRes.rows.map((r) => ({
        ...r,
        row_data: parseJsonField(r.row_data, {})
      }));

      const asnRes = await db.query(
        `SELECT * FROM agent_assignments WHERE campaign_id = $1 ORDER BY assigned_at DESC`,
        [campaignId]
      );
      assignments = asnRes.rows.map((a) => ({
        ...a,
        selected_columns: parseJsonField(a.selected_columns, []),
        record_ids: parseJsonField(a.record_ids, [])
      }));
    } else {
      campaign = memoryStore.campaigns.find((c) => c.id === campaignId);
      if (!campaign) return res.status(404).json({ success: false, message: "Campaign not found." });
      records = memoryStore.campaign_records
        .filter((r) => r.campaign_id === campaignId)
        .sort((a, b) => a.row_index - b.row_index);
      assignments = memoryStore.agent_assignments.filter((a) => a.campaign_id === campaignId);
    }

    const analysis = await annotateRecordsWithDuplicates(campaign, records);
    return res.status(200).json({
      success: true,
      data: { campaign, records: analysis.records, assignments }
    });
  } catch (err) {
    console.error("Supervisor getCampaignDetails error:", err);
    return res.status(500).json({ success: false, message: "Failed to load campaign details." });
  }
};

export const assignCampaignRecords = async (req, res) => {
  try {
    ensureMemoryStore();
    const { campaignId } = req.params;
    const { agentId, selectedColumns, recordIds, selectAll } = req.body;

    if (!agentId) return res.status(400).json({ success: false, message: "Agent selection is required." });
    if (!Array.isArray(selectedColumns) || selectedColumns.length === 0) {
      return res.status(400).json({ success: false, message: "Please tick at least one column to show to the telecaller." });
    }

    let targetRecordIds = Array.isArray(recordIds) ? recordIds : [];
    if (selectAll) {
      if (db.isPgActive()) {
        const allRes = await db.query(`SELECT id FROM campaign_records WHERE campaign_id = $1`, [campaignId]);
        targetRecordIds = allRes.rows.map((r) => r.id);
      } else {
        targetRecordIds = memoryStore.campaign_records
          .filter((r) => r.campaign_id === campaignId)
          .map((r) => r.id);
      }
    }

    if (targetRecordIds.length === 0) {
      return res.status(400).json({ success: false, message: "Please select at least one record (or Select All)." });
    }

    const assignment = {
      id: `asn_${uuidv4()}`,
      campaign_id: campaignId,
      agent_id: agentId,
      selected_columns: selectedColumns,
      record_ids: targetRecordIds,
      assigned_at: new Date().toISOString()
    };

    if (db.isPgActive()) {
      await db.query(
        `DELETE FROM agent_assignments WHERE campaign_id = $1 AND agent_id = $2`,
        [campaignId, agentId]
      );
      await db.query(
        `INSERT INTO agent_assignments (id, campaign_id, agent_id, selected_columns, record_ids)
         VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)`,
        [
          assignment.id,
          campaignId,
          agentId,
          JSON.stringify(selectedColumns),
          JSON.stringify(targetRecordIds)
        ]
      );
      await db.query(
        `UPDATE campaign_records
         SET assigned_agent_id = $1,
             status = CASE WHEN status = 'PROCEEDED' THEN 'PROCEEDED' ELSE 'ASSIGNED' END
         WHERE campaign_id = $2 AND id = ANY($3::varchar[])`,
        [agentId, campaignId, targetRecordIds]
      );
    } else {
      memoryStore.agent_assignments = memoryStore.agent_assignments.filter(
        (a) => !(a.campaign_id === campaignId && a.agent_id === agentId)
      );
      memoryStore.agent_assignments.unshift(assignment);
      const idSet = new Set(targetRecordIds);
      memoryStore.campaign_records.forEach((r) => {
        if (r.campaign_id === campaignId && idSet.has(r.id)) {
          r.assigned_agent_id = agentId;
          if (r.status !== "PROCEEDED") r.status = "ASSIGNED";
        }
      });
    }

    cacheService.delPattern("supervisor:*");
    return res.status(200).json({
      success: true,
      message: `Assigned ${targetRecordIds.length} records with ${selectedColumns.length} selected columns.`,
      data: assignment
    });
  } catch (err) {
    console.error("Supervisor assignCampaignRecords error:", err);
    return res.status(500).json({ success: false, message: "Failed to assign records." });
  }
};

// ── 5. AGENTS (MINIMAL CREATE + COMPLETE PROFILE IN AGENT LIST) ─────────
export const getAgents = async (req, res) => {
  try {
    ensureMemoryStore();
    const supervisorId = req.user?.id || "usr_supervisor";
    const cacheKey = `supervisor:agents:${supervisorId}`;
    const cached = cacheService.get(cacheKey);
    if (cached) {
      return res.status(200).json({ success: true, data: cached, cached: true });
    }
    let agents = [];
    if (db.isPgActive()) {
      const result = await db.query(
        `SELECT * FROM agents WHERE supervisor_id = $1 OR supervisor_id IS NULL ORDER BY created_at DESC`,
        [supervisorId]
      );
      agents = result.rows;
    } else {
      agents = memoryStore.agents.filter((a) => !a.supervisor_id || a.supervisor_id === supervisorId);
    }
    const sanitized = agents.map(({ password_hash, ...rest }) => rest);
    cacheService.set(cacheKey, sanitized, 60);
    return res.status(200).json({ success: true, data: sanitized });
  } catch (err) {
    console.error("Supervisor getAgents error:", err);
    return res.status(500).json({ success: false, message: "Failed to load agents." });
  }
};

export const createAgent = async (req, res) => {
  try {
    ensureMemoryStore();
    const { name, email, mobile, role } = req.body;
    if (!name?.trim() || !email?.trim() || !mobile?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Agent Name, Email, and Mobile Number are required."
      });
    }

    const agentRole = role === "FIELD_AGENT" ? "FIELD_AGENT" : "CALLER";
    const channel = agentRole === "FIELD_AGENT" ? "FIELD" : "CALL";
    const prefix = agentRole === "FIELD_AGENT" ? "FA" : "TC";
    const agentCode = `PM-${prefix}-${uuidv4().slice(0, 6).toUpperCase()}`;
    const tempPasswordHash = await bcrypt.hash(agentCode, 10);

    const agent = {
      id: `agt_${uuidv4()}`,
      agent_code: agentCode,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      mobile: mobile.trim(),
      role: agentRole,
      supervisor_id: req.user?.id || "usr_supervisor",
      profile_completed: false,
      channel,
      password_hash: tempPasswordHash,
      must_change_password: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    if (db.isPgActive()) {
      await db.query(
        `INSERT INTO agents (
          id, agent_code, name, email, mobile, role, supervisor_id, profile_completed, channel, password_hash, must_change_password
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE, $8, $9, TRUE)`,
        [
          agent.id,
          agent.agent_code,
          agent.name,
          agent.email,
          agent.mobile,
          agent.role,
          agent.supervisor_id,
          agent.channel,
          agent.password_hash
        ]
      );
      await db.query(
        `INSERT INTO users (
          id, employee_id, email, password_hash, full_name, phone, role, department, designation, must_change_password, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'Operations', $8, TRUE, TRUE)
        ON CONFLICT (id) DO UPDATE SET
          employee_id = EXCLUDED.employee_id,
          email = EXCLUDED.email,
          password_hash = EXCLUDED.password_hash,
          full_name = EXCLUDED.full_name,
          phone = EXCLUDED.phone,
          role = EXCLUDED.role,
          designation = EXCLUDED.designation,
          must_change_password = TRUE,
          updated_at = CURRENT_TIMESTAMP`,
        [
          agent.id,
          agent.agent_code,
          agent.email,
          agent.password_hash,
          agent.name,
          agent.mobile,
          agent.role,
          agent.role === "FIELD_AGENT" ? "Field Agent" : "Telecaller"
        ]
      );
    }
    memoryStore.agents.unshift(agent);
    cacheService.delPattern("supervisor:*");

    const { password_hash, ...safeAgent } = agent;
    return res.status(201).json({
      success: true,
      message: `Agent created. Temporary Password is Agent ID: ${agentCode}`,
      data: { ...safeAgent, tempPassword: agentCode }
    });
  } catch (err) {
    console.error("Supervisor createAgent error:", err);
    return res.status(500).json({ success: false, message: "Failed to create agent." });
  }
};

export const completeAgent = async (req, res) => {
  try {
    ensureMemoryStore();
    const { agentId } = req.params;
    const {
      yucollectId,
      agencyEmployeeId,
      channel,
      product,
      bucket,
      dra,
      area,
      basePincode,
      residencePincode,
      currentAddress,
      permanentAddress,
      experience,
      aadharNumber,
      panNumber,
      bankAccount,
      ifscCode
    } = req.body;

    if (db.isPgActive()) {
      const result = await db.query(
        `UPDATE agents SET
          yucollect_id = $1,
          agency_employee_id = $2,
          channel = $3,
          product = $4,
          bucket = $5,
          dra = $6,
          area = $7,
          base_pincode = $8,
          residence_pincode = $9,
          current_address = $10,
          permanent_address = $11,
          experience = $12,
          aadhar_number = $13,
          pan_number = $14,
          bank_account = $15,
          ifsc_code = $16,
          profile_completed = TRUE,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $17
        RETURNING *`,
        [
          yucollectId || null,
          agencyEmployeeId || null,
          channel || "CALL",
          product || null,
          bucket || null,
          dra || "No",
          area || null,
          basePincode || null,
          residencePincode || null,
          currentAddress || null,
          permanentAddress || null,
          experience || null,
          aadharNumber || null,
          panNumber || null,
          bankAccount || null,
          ifscCode || null,
          agentId
        ]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Agent not found." });
      }
      cacheService.delPattern("supervisor:*");
      return res.status(200).json({
        success: true,
        message: "Agent profile completed.",
        data: result.rows[0]
      });
    }

    const idx = memoryStore.agents.findIndex((a) => a.id === agentId);
    if (idx === -1) return res.status(404).json({ success: false, message: "Agent not found." });
    memoryStore.agents[idx] = {
      ...memoryStore.agents[idx],
      yucollect_id: yucollectId,
      agency_employee_id: agencyEmployeeId,
      channel: channel || "CALL",
      product,
      bucket,
      dra,
      area,
      base_pincode: basePincode,
      residence_pincode: residencePincode,
      current_address: currentAddress,
      permanent_address: permanentAddress,
      experience,
      aadhar_number: aadharNumber,
      pan_number: panNumber,
      bank_account: bankAccount,
      ifsc_code: ifscCode,
      profile_completed: true,
      updated_at: new Date().toISOString()
    };
    return res.status(200).json({
      success: true,
      message: "Agent profile completed.",
      data: memoryStore.agents[idx]
    });
  } catch (err) {
    console.error("Supervisor completeAgent error:", err);
    return res.status(500).json({ success: false, message: "Failed to complete agent profile." });
  }
};

// ── 6. TELECALLER ASSIGNMENTS (ONLY SELECTED COLUMNS) ───────────────────
export const getTelecallerAssignments = async (req, res) => {
  try {
    ensureMemoryStore();
    const userEmail = (req.user?.email || "").toLowerCase();
    const userId = req.user?.id;

    let agent = null;
    let assignments = [];

    if (db.isPgActive()) {
      const agRes = await db.query(
        `SELECT * FROM agents WHERE LOWER(email) = $1 OR id = $2 LIMIT 1`,
        [userEmail, userId]
      );
      agent = agRes.rows[0] || null;
      if (!agent) {
        return res.status(200).json({ success: true, data: { agent: null, campaigns: [] } });
      }

      const asnRes = await db.query(
        `SELECT a.*,
          cmp.name AS campaign_name,
          cmp.category AS campaign_type,
          cmp.file_name,
          cmp.work_id,
          cmp.client_id,
          w.name AS work_name,
          cli.name AS client_name
         FROM agent_assignments a
         JOIN campaigns cmp ON cmp.id = a.campaign_id
         LEFT JOIN works w ON w.id = cmp.work_id
         LEFT JOIN work_clients cli ON cli.id = cmp.client_id
         WHERE a.agent_id = $1
         ORDER BY a.assigned_at DESC`,
        [agent.id]
      );

      for (const a of asnRes.rows) {
        const selectedColumns = parseJsonField(a.selected_columns, []);
        const recIds = parseJsonField(a.record_ids, []);
        let records = [];
        if (recIds.length > 0) {
          const recRes = await db.query(
            `SELECT * FROM campaign_records
             WHERE campaign_id = $1 AND id = ANY($2::varchar[])
             ORDER BY row_index ASC`,
            [a.campaign_id, recIds]
          );
          let logsByRecord = new Map();
          try {
            const logsRes = await db.query(
              `SELECT * FROM call_logs
               WHERE record_id = ANY($1::varchar[])
               ORDER BY created_at DESC`,
              [recIds]
            );
            logsRes.rows.forEach((l) => {
              if (!logsByRecord.has(l.record_id)) logsByRecord.set(l.record_id, []);
              logsByRecord.get(l.record_id).push(l);
            });
          } catch {
            // Ignore if call_logs table not yet migrated
          }
          records = recRes.rows.map((r) => {
            const fullRow = parseJsonField(r.row_data, {});
            const projected = {};
            selectedColumns.forEach((col) => {
              projected[col] = fullRow[col] ?? "";
            });
            return {
              id: r.id,
              row_index: r.row_index,
              status: r.status,
              disposition: r.disposition,
              proceeded_at: r.proceeded_at,
              row_data: projected,
              call_logs: logsByRecord.get(r.id) || []
            };
          });
        }
        assignments.push({
          assignment_id: a.id,
          work_id: a.work_id,
          work_name: a.work_name || "Work",
          client_id: a.client_id,
          client_name: a.client_name || "Client",
          campaign_id: a.campaign_id,
          campaign_name: a.campaign_name,
          campaign_type: a.campaign_type,
          selected_columns: selectedColumns,
          records
        });
      }
    } else {
      agent = memoryStore.agents.find(
        (a) => a.email.toLowerCase() === userEmail || a.id === userId
      ) || null;
      if (!agent) {
        return res.status(200).json({ success: true, data: { agent: null, campaigns: [] } });
      }
      const asnList = memoryStore.agent_assignments.filter((a) => a.agent_id === agent.id);
      assignments = asnList.map((a) => {
        const cmp = memoryStore.campaigns.find((c) => c.id === a.campaign_id);
        const work = cmp ? memoryStore.works.find((w) => w.id === cmp.work_id) : null;
        const client = cmp ? memoryStore.work_clients.find((c) => c.id === cmp.client_id) : null;
        const recSet = new Set(a.record_ids || []);
        const recs = memoryStore.campaign_records
          .filter((r) => r.campaign_id === a.campaign_id && recSet.has(r.id))
          .map((r) => {
            const projected = {};
            (a.selected_columns || []).forEach((col) => {
              projected[col] = r.row_data?.[col] ?? "";
            });
            return {
              id: r.id,
              row_index: r.row_index,
              status: r.status,
              disposition: r.disposition,
              proceeded_at: r.proceeded_at,
              row_data: projected,
              call_logs: memoryStore.call_logs
                .filter((l) => l.record_id === r.id)
                .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            };
          });
        return {
          assignment_id: a.id,
          work_id: cmp?.work_id || "work_default",
          work_name: work?.name || "Work",
          client_id: cmp?.client_id || "client_default",
          client_name: client?.name || "Client",
          campaign_id: a.campaign_id,
          campaign_name: cmp?.name || "Campaign",
          campaign_type: cmp?.category || "CALL",
          selected_columns: a.selected_columns || [],
          records: recs
        };
      });
    }

    return res.status(200).json({ success: true, data: { agent, campaigns: assignments } });
  } catch (err) {
    console.error("Supervisor getTelecallerAssignments error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch telecaller assignments." });
  }
};

export const proceedTelecallerRecord = async (req, res) => {
  try {
    ensureMemoryStore();
    const { recordId } = req.params;
    const {
      disposition,
      pollType,
      feedbackType,
      remarks,
      callDurationSeconds = 0,
      customerPhone = "",
      recordingStatus = "RECORDED"
    } = req.body;

    const finalFeedback = (feedbackType || disposition || "Proceeded").trim();
    const finalPoll = pollType === "NEGATIVE" ? "NEGATIVE" : "POSITIVE";
    const agentId = req.user?.id || "usr_caller";

    let updatedRecord = null;
    let savedLog = null;

    if (db.isPgActive()) {
      const result = await db.query(
        `UPDATE campaign_records
         SET status = 'PROCEEDED', proceeded_at = CURRENT_TIMESTAMP, disposition = $1
         WHERE id = $2
         RETURNING *`,
        [finalFeedback, recordId]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Record not found." });
      }
      updatedRecord = result.rows[0];

      const logId = `call_${uuidv4()}`;
      const logRes = await db.query(
        `INSERT INTO call_logs (
          id, record_id, campaign_id, agent_id, customer_phone, call_duration_seconds,
          poll_type, feedback_type, remarks, recording_status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          logId,
          recordId,
          updatedRecord.campaign_id,
          agentId,
          customerPhone || null,
          Number(callDurationSeconds) || 0,
          finalPoll,
          finalFeedback,
          (remarks || "").trim() || null,
          recordingStatus || "RECORDED"
        ]
      );
      savedLog = logRes.rows[0];
    } else {
      const rec = memoryStore.campaign_records.find((r) => r.id === recordId);
      if (!rec) return res.status(404).json({ success: false, message: "Record not found." });
      rec.status = "PROCEEDED";
      rec.proceeded_at = new Date().toISOString();
      rec.disposition = finalFeedback;
      updatedRecord = rec;

      savedLog = {
        id: `call_${uuidv4()}`,
        record_id: recordId,
        campaign_id: rec.campaign_id,
        agent_id: agentId,
        customer_phone: customerPhone || null,
        call_duration_seconds: Number(callDurationSeconds) || 0,
        poll_type: finalPoll,
        feedback_type: finalFeedback,
        remarks: (remarks || "").trim() || null,
        recording_status: recordingStatus || "RECORDED",
        created_at: new Date().toISOString()
      };
      memoryStore.call_logs.unshift(savedLog);
    }

    cacheService.delPattern("supervisor:*");
    return res.status(200).json({
      success: true,
      message: "Call feedback saved and record marked as proceeded.",
      data: { record: updatedRecord, callLog: savedLog }
    });
  } catch (err) {
    console.error("Supervisor proceedTelecallerRecord error:", err);
    return res.status(500).json({ success: false, message: "Failed to proceed record." });
  }
};

export const changeAgentPassword = async (req, res) => {
  try {
    ensureMemoryStore();
    const { newPassword } = req.body;
    if (!newPassword || String(newPassword).trim().length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long."
      });
    }

    const userId = req.user?.id;
    const userEmail = (req.user?.email || "").toLowerCase();
    const empId = (req.user?.employeeId || "").toLowerCase();
    const hashed = await bcrypt.hash(String(newPassword).trim(), 10);

    if (db.isPgActive()) {
      const result = await db.query(
        `UPDATE agents
         SET password_hash = $1, must_change_password = FALSE, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 OR LOWER(email) = $3 OR LOWER(agent_code) = $4
         RETURNING id, agent_code, name, email, role, must_change_password`,
        [hashed, userId, userEmail, empId]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Agent account not found." });
      }
      await db.query(
        `UPDATE users
         SET password_hash = $1, must_change_password = FALSE, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 OR LOWER(email) = $3 OR LOWER(employee_id) = $4`,
        [hashed, userId, userEmail, empId]
      );
    }

    const idx = memoryStore.agents.findIndex(
      (a) =>
        a.id === userId ||
        (a.email && a.email.toLowerCase() === userEmail) ||
        (a.agent_code && a.agent_code.toLowerCase() === empId)
    );
    if (idx !== -1) {
      memoryStore.agents[idx].password_hash = hashed;
      memoryStore.agents[idx].must_change_password = false;
      memoryStore.agents[idx].updated_at = new Date().toISOString();
    }
    cacheService.delPattern("supervisor:*");

    return res.status(200).json({
      success: true,
      message: "Password updated successfully and saved in database."
    });
  } catch (err) {
    console.error("Supervisor changeAgentPassword error:", err);
    return res.status(500).json({ success: false, message: "Failed to update password." });
  }
};
