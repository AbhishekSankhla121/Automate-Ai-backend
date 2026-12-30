import { ENCRYPTION_KEY } from "./enviromentvariables.js";
import crypto from "node:crypto";

const algorithm = "aes-256-gcm";
const hex64Regex = /^[0-9a-fA-F]{64}$/;

const getKey = () => {
  if (!ENCRYPTION_KEY || !hex64Regex.test(ENCRYPTION_KEY)) {
    throw new Error("ENCRYPTION_KEY must be 64 hex characters");
  }

  return Buffer.from(ENCRYPTION_KEY, "hex");
};

// Encrypt OAuth tokens
export const encrypt = (text) => {
  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv(algorithm, getKey(), iv);

  const data = cipher.update(text, "utf8", "hex") + cipher.final("hex");

  const tag = cipher.getAuthTag();

  return [iv.toString("hex"), tag.toString("hex"), data].join(":");
};

// Decrypt OAuth tokens
export const decrypt = (value) => {
  const format = /^[0-9a-f]{24}:[0-9a-f]{32}:(?:[0-9a-f]{2})*$/i;

  if (typeof value !== "string" || !format.test(value)) {
    throw new Error("Invalid encrypted value");
  }

  const [iv, tag, data] = value.split(":");

  const decipher = crypto.createDecipheriv(
    algorithm,
    getKey(),
    Buffer.from(iv, "hex"),
  );

  decipher.setAuthTag(Buffer.from(tag, "hex"));

  return Buffer.concat([
    decipher.update(data, "hex"),
    decipher.final(),
  ]).toString("utf8");
};
