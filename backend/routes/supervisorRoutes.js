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
router.get("/supervisor/works", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), getWorks);
router.post("/supervisor/works", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), createWork);

router.get("/supervisor/works/:workId/clients", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), getWorkClients);
router.post("/supervisor/works/:workId/clients", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), createWorkClient);
router.patch("/supervisor/clients/:clientId/caller-ids", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), addClientCallerId);

router.get("/supervisor/clients/:clientId/campaigns", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), getClientCampaigns);
router.get("/supervisor/clients/:clientId/campaigns/last-settings", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), getLastCampaignSettings);
router.get("/supervisor/campaign-static-setting", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), getStaticCampaignSetting);
router.post("/supervisor/campaign-static-setting", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), saveStaticCampaignSetting);
router.post(
  "/supervisor/clients/:clientId/campaigns",
  authenticate,
  requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"),
  upload.single("file"),
  createClientCampaign
);
router.patch("/supervisor/campaigns/:campaignId", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), updateClientCampaign);

router.get("/supervisor/campaigns/:campaignId/view-file", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), getCampaignViewFile);
router.get("/supervisor/campaigns/:campaignId", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), getCampaignDetails);
router.post("/supervisor/campaigns/:campaignId/assign", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), assignCampaignRecords);

router.get("/supervisor/agents", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), getAgents);
router.post("/supervisor/agents", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), createAgent);
router.patch("/supervisor/agents/:agentId/complete", authenticate, requireRoles("SUPERVISOR", "ADMIN", "SUPER_ADMIN"), completeAgent);

// Telecaller Routes
router.get("/telecaller/assignments", authenticate, getTelecallerAssignments);
router.post("/telecaller/records/:recordId/proceed", authenticate, proceedTelecallerRecord);
router.post("/telecaller/change-password", authenticate, changeAgentPassword);

export default router;
