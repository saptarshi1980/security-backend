const pool = require("../db");
const path = require("path");
const fs = require("fs");
const PDFDocument = require("pdfkit");

/**
 * ----------------------------------------
 * 1️⃣ Create a new incident
 * ----------------------------------------
 */
exports.createIncident = async (req, res) => {
  try {
    const { message } = req.body;
    const userId = req.user.userId;

    if (!message) {
      return res.status(400).json({ message: "Message is required" });
    }

    const incidentCode = `INC-${new Date().getFullYear()}-${Date.now()}`;

    // Insert incident
    const [result] = await pool.query(
      "INSERT INTO incidents (incident_code, message, created_by) VALUES (?, ?, ?)",
      [incidentCode, message, userId]
    );

    const incidentId = result.insertId;

    // Insert images if uploaded
    if (req.files && req.files.length > 0) {
      const imageValues = req.files.map(file => [
        incidentId,
        `/uploads/${file.filename}`
      ]);

      await pool.query(
        "INSERT INTO incident_images (incident_id, image_path) VALUES ?",
        [imageValues]
      );
    }

    res.status(201).json({
      incidentId,
      incidentCode,
      message: "Incident recorded successfully"
    });

  } catch (err) {
    console.error("CREATE INCIDENT ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
};


/**
 * ----------------------------------------
 * 2️⃣ Get all incidents (for UI view)
 * ----------------------------------------
 */
exports.getIncidents = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        i.id,
        i.incident_code,
        i.message,
        i.created_at,
        u.username AS reported_by,
        u.role,
        GROUP_CONCAT(ii.image_path) AS images
      FROM incidents i
      JOIN users u ON i.created_by = u.id
      LEFT JOIN incident_images ii ON i.id = ii.incident_id
      GROUP BY i.id
      ORDER BY i.created_at DESC
    `);

    const incidents = rows.map(r => ({
      ...r,
      images: r.images ? r.images.split(",") : []
    }));

    res.json(incidents);

  } catch (err) {
    console.error("GET INCIDENTS ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
};


/**
 * ----------------------------------------
 * 3️⃣ Download Incident Report PDF
 * ----------------------------------------
 */
exports.downloadIncidentReportPDF = async (req, res) => {
  try {
    const incidentId = req.params.id;

    // 1️⃣ Fetch incident basic details
    const [incidentRows] = await pool.query(
      `SELECT i.incident_code, i.message, i.created_at,
              u.username AS reported_by
       FROM incidents i
       JOIN users u ON i.created_by = u.id
       WHERE i.id = ?`,
      [incidentId]
    );

    if (!incidentRows.length) {
      return res.status(404).send("Incident not found");
    }

    const incident = incidentRows[0];

    // 2️⃣ Fetch images separately (IMPORTANT FIX)
    const [imageRows] = await pool.query(
      "SELECT image_path FROM incident_images WHERE incident_id = ?",
      [incidentId]
    );

    // Create PDF
    const doc = new PDFDocument({ margin: 50 });

    // Set headers
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=${incident.incident_code}.pdf`
    );
    res.setHeader("Content-Type", "application/pdf");

    doc.pipe(res);

    // ---------- PDF Content ----------

    doc.fontSize(20).text("Incident Report", { align: "center" });
    doc.moveDown();

    doc.fontSize(14).text(`Incident Code: ${incident.incident_code}`);
    doc.text(`Reported By: ${incident.reported_by}`);
    doc.text(`Date: ${new Date(incident.created_at).toLocaleString()}`);
    doc.moveDown();

    doc.fontSize(16).text("Incident Details:");
    doc.moveDown(0.5);
    doc.fontSize(12).text(incident.message, {
      align: "left"
    });
    doc.moveDown();

    // ---------- Images ----------
    // ---------- Images ----------
if (imageRows.length > 0) {
  doc.addPage();
  doc.fontSize(16).text("Attached Images");
  doc.moveDown();

  const maxWidth = 450;
  const maxHeight = 350;

  for (const img of imageRows) {
    const absolutePath = path.join(
      __dirname,
      "..",
      "uploads",
      path.basename(img.image_path)
    );

    if (fs.existsSync(absolutePath)) {

      // Get current Y position
      const currentY = doc.y;

      // Check if enough space left on page
      const remainingHeight = doc.page.height - currentY - 50;

      if (remainingHeight < maxHeight) {
        doc.addPage();
      }

      doc.image(absolutePath, {
        fit: [maxWidth, maxHeight],
        align: "center"
      });

      doc.moveDown(1);
    }
  }
}


    doc.end();

  } catch (err) {
    console.error("PDF GENERATION ERROR:", err);
    res.status(500).send("Server error");
  }
};



