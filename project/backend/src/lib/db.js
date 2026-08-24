import mongoose from "mongoose";

let connected = false;

export async function connectDB() {
  if (connected) return;
  const uri = process.env.MONGO_URL;
  const dbName = process.env.DB_NAME;
  if (!uri || !dbName) throw new Error("MONGO_URL and DB_NAME must be set in .env");
  await mongoose.connect(uri, { dbName });
  connected = true;
  // eslint-disable-next-line no-console
  console.log(`[db] connected to MongoDB (${dbName})`);
}
