import express from "express";
import multer from "multer";
import {
  getWorks,
  createWork,
  getWorkClients,
  createWorkClient,
  addClientCallerId,
  getClientCampaigns,
  getLastCampaignSettings,
  createClientCampaign,
  updateClientCampaign,
  getStaticCampaignSetting,
  saveStaticCampaignSetting,
  getCampaignViewFile,
  getCampaignDetails,
  assignCampaignRecords,
  getAgents,
  createAgent,
  completeAgent,
  getTelecallerAssignments,
  proceedTelecallerRecord,
  changeAgentPassword
} from "../controllers/supervisorController.js";
import { authenticate, requireRoles } from "../middleware/authMiddleware.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }
});

// Supervisor Routes
router.get("/supervisor/works", authenticate, requireRoles("SUPERVISOR", "ADMIN"), getWorks);
router.post("/supervisor/works", authenticate, requireRoles("SUPERVISOR", "ADMIN"), createWork);

router.get("/supervisor/works/:workId/clients", authenticate, requireRoles("SUPERVISOR", "ADMIN"), getWorkClients);
router.post("/supervisor/works/:workId/clients", authenticate, requireRoles("SUPERVISOR", "ADMIN"), createWorkClient);
router.patch("/supervisor/clients/:clientId/caller-ids", authenticate, requireRoles("SUPERVISOR", "ADMIN"), addClientCallerId);

router.get("/supervisor/clients/:clientId/campaigns", authenticate, requireRoles("SUPERVISOR", "ADMIN"), getClientCampaigns);
router.get("/supervisor/clients/:clientId/campaigns/last-settings", authenticate, requireRoles("SUPERVISOR", "ADMIN"), getLastCampaignSettings);
router.get("/supervisor/campaign-static-setting", authenticate, requireRoles("SUPERVISOR", "ADMIN"), getStaticCampaignSetting);
router.post("/supervisor/campaign-static-setting", authenticate, requireRoles("SUPERVISOR", "ADMIN"), saveStaticCampaignSetting);
router.post(
  "/supervisor/clients/:clientId/campaigns",
  authenticate,
  requireRoles("SUPERVISOR", "ADMIN"),
  upload.single("file"),
  createClientCampaign
);
router.patch("/supervisor/campaigns/:campaignId", authenticate, requireRoles("SUPERVISOR", "ADMIN"), updateClientCampaign);

router.get("/supervisor/campaigns/:campaignId/view-file", authenticate, requireRoles("SUPERVISOR", "ADMIN"), getCampaignViewFile);
router.get("/supervisor/campaigns/:campaignId", authenticate, requireRoles("SUPERVISOR", "ADMIN"), getCampaignDetails);
router.post("/supervisor/campaigns/:campaignId/assign", authenticate, requireRoles("SUPERVISOR", "ADMIN"), assignCampaignRecords);

router.get("/supervisor/agents", authenticate, requireRoles("SUPERVISOR", "ADMIN"), getAgents);
router.post("/supervisor/agents", authenticate, requireRoles("SUPERVISOR", "ADMIN"), createAgent);
router.patch("/supervisor/agents/:agentId/complete", authenticate, requireRoles("SUPERVISOR", "ADMIN"), completeAgent);

// Telecaller Routes
router.get("/telecaller/assignments", authenticate, getTelecallerAssignments);
router.post("/telecaller/records/:recordId/proceed", authenticate, proceedTelecallerRecord);
router.post("/telecaller/change-password", authenticate, changeAgentPassword);

export default router;
