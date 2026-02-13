const express = require("express");
const cors = require("cors"); // ✅ import cors
const app = express();
const path = require("path");

console.log("🔥 APP.JS LOADED");
app.use((req, res, next) => {
  console.log("INCOMING:", req.method, req.originalUrl);
  next();
});

// ✅ Enable CORS for your frontend
app.use(cors({
  origin: ["http://localhost:5173", "http://172.16.0.59"],
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// middleware
app.use(express.json());

// routes
const authRoutes = require("./routes/auth.routes");
const incidentRoutes = require("./routes/incidentRoutes");

// mount routes
app.use("/api/auth", authRoutes);
app.use("/api/incidents", incidentRoutes);

//app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use(
  "/uploads",
  express.static(
    process.env.UPLOAD_DIR ||
    path.join(__dirname, "uploads")
  )
);

module.exports = app;
