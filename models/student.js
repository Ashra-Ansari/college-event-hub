
const mongoose = require("mongoose");


const studentSchema = new mongoose.Schema({
  studentId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  role: { type: String, enum: ["student", "organizer"], default: "student" },
});

module.exports = mongoose.model("Student", studentSchema);
