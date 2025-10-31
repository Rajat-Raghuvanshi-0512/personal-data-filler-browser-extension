import fs from "fs";
import dotenv from "dotenv";
import CryptoJS from "crypto-js";

const PASSWORD = process.env.EXTENSION_ENCRYPT_KEY || "my-secret-key";

const env = dotenv.config().parsed;
const ciphertext = CryptoJS.AES.encrypt(
  JSON.stringify(env),
  PASSWORD
).toString();

fs.mkdirSync("./utils", { recursive: true });
fs.writeFileSync(
  "./utils/envData.enc.json",
  JSON.stringify({ data: ciphertext }, null, 2)
);

console.log("✅ Encrypted env data saved to utils/envData.enc.json");
