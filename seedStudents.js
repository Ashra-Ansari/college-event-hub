require("dotenv").config();
const mongoose = require("mongoose");
const Student = require("./models/student.js");
const students = require("./data/students.json");

async function seed() {
  await mongoose.connect(process.env.ATLASDB_URL);
  await Student.deleteMany({});
  await Student.insertMany(students);
  console.log("Seeded", students.length, "students");
  await mongoose.disconnect();
}

seed().catch(console.error);