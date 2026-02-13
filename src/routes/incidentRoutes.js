const express = require("express");
const router = express.Router();

console.log("✅ incidentRoutes.js loaded");

const authMiddleware = require("../middleware/authMiddleware");
const upload = require("../middleware/upload");
const incidentController = require("../controllers/incident.controller");

// create incident (text + images)
router.post(
  "/",
  authMiddleware,
  upload.array("images", 5),   // <—— NEW
  incidentController.createIncident
);

// list incidents
router.get("/", authMiddleware, incidentController.getIncidents);

router.get(
  "/:id/report-pdf",
  authMiddleware,
  incidentController.downloadIncidentReportPDF
);

module.exports = router;
