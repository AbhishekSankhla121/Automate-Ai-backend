import { initializeApp, cert } from "firebase-admin/app";
import "dotenv/config"
const privateKey = process.env.PRIVATE_KEY
  ?.trim()
  .replace(/^"|"$/g, "")   // remove surrounding quotes
  .replace(/\\n/g, "\n");  // turn literal \n into real newlines
export const firebaseapp = initializeApp({
    credential: cert({
  "type": "service_account",
  "project_id": "fasalbazar-c1266",
  "private_key_id": process.env.PRIVATE_KEY_ID,
  "private_key": privateKey,
  "client_email": "firebase-adminsdk-j3l05@fasalbazar-c1266.iam.gserviceaccount.com",
  "client_id": "111157009609484246437",
  "auth_uri": "https://accounts.google.com/o/oauth2/auth",
  "token_uri": "https://oauth2.googleapis.com/token",
  "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
  "client_x509_cert_url": "https://www.googleapis.com/robot/v1/metadata/x509/firebase-adminsdk-j3l05%40fasalbazar-c1266.iam.gserviceaccount.com",
  "universe_domain": "googleapis.com"
})
});