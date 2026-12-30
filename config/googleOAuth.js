import { google } from "googleapis";
import {
  Google_Client_ID,
  Google_Client_Secret,
  Google_Redirect_Uri,
} from "./enviromentvariables.js";

export const googleOauth2Client = new google.auth.OAuth2(
  Google_Client_ID,
  Google_Client_Secret,
  Google_Redirect_Uri,
);

export const scopes = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.readonly",
];
