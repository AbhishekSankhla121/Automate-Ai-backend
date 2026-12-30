import { google } from "googleapis";
import {
  FRONTEND_URL,
  INSTAGRAM_APP_ID,
  INSTAGRAM_CONFIG_ID,
  INSTAGRAM_GRAPH_VERSION,
  INSTAGRAM_SECRET,
  ISTAGRAM_REDIRECT_URL,
  JWT_SECRET,
} from "../config/enviromentvariables.js";
import { googleOauth2Client, scopes } from "../config/googleOAuth.js";
import jwt from "jsonwebtoken";
import { Integration } from "../Models/integration.model.js";
import { encrypt } from "../config/encrypt-decrypt.js";
import axios from "axios";

export const connectGoogle = (req, res) => {
  try {
    const userId = String(req.user._id);
    const state = jwt.sign(
      {
        userId,
        purpose: "google-oauth",
      },
      JWT_SECRET,
      {
        expiresIn: "10m",
      },
    );
    const url = googleOauth2Client.generateAuthUrl({
      access_type: "offline",
      scope: scopes,
      state,
      prompt: "consent",
    });

    return res.status(200).json({
      success: true,
      url,
    });
  } catch (error) {
    return res.status(200).json({
      success: false,
      message: `Connect google error: ${error}`,
    });
  }
};

export const googleCallback = async (req, res) => {
  try {
    const { code, state, error } = req.query;
    if (error)
      return res.status(400).json({ message: "google authorization failed" });
    const decoded = jwt.verify(state, JWT_SECRET);
    if (decoded.purpose !== "google-oauth" || !decoded.userId)
      return res.status(400).json({ message: "Invalid Oauth state" });
    const { tokens } = await googleOauth2Client.getToken(code);
    googleOauth2Client.setCredentials(tokens);

    const Oauth2 = google.oauth2({
      version: "v2",
      auth: googleOauth2Client,
    });
    const { data: profile } = await Oauth2.userinfo.get();
    if (!profile.id || !profile.email)
      return res
        .status(400)
        .json({ message: "Unable to identify google account" });
    const filter = {
      userId: decoded.userId,
      provider: "google",
      providerAccoundId: profile.id,
    };

    let connection = await Integration.findOne(filter).select(
      "+tokens.accessToken +tokens.refreshToken",
    );

    if (!connection) {
      connection = new Integration({
        ...filter,
        services: [],
        tokens: {},
      });
    }
    connection.services = [
      ...new Set([...(connection.services || []), "gmail", "google_calender"]),
    ];

    connection.account = {
      ...connection.account?.toObject?.(),
      email: profile.email,
      displayName: profile.name || "",
    };
    connection.scopes = tokens.scope ? tokens.scope.split(" ") : scopes;
    if (tokens.access_token)
      connection.tokens.accessToken = encrypt(tokens.access_token);
    if (tokens.refresh_token)
      connection.tokens.refreshToken = encrypt(tokens.refresh_token);
    if (tokens.expiry_date) connection.tokens.expiresAt = tokens.expiry_date;

    connection.status = "connected";
    connection.connectedAt = new Date();
    await connection.save();

    return res.redirect(`${FRONTEND_URL}/integrations?google=connected`);
  } catch (error) {
    return res.status(500).json({
      message: `google callback error: ${error}`,
    });
  }
};

const INSTAGRAM_SCOPES = ["instagram_basic", "instagram_content_publish"];
export const connectInstagram = (req, res) => {
  try {
    const userId = String(req.user._id);
    const state = jwt.sign(
      {
        userId,
        purpose: "instagram-oauth",
      },
      JWT_SECRET,
      {
        expiresIn: "10m",
      },
    );

    const params = new URLSearchParams({
      client_id: INSTAGRAM_APP_ID,
      config_id: INSTAGRAM_CONFIG_ID,
      display: "popup",
      override_default_response_type: "true",
      redirect_uri: ISTAGRAM_REDIRECT_URL,
      response_type: "code",
      state,
      prompt: "login",
    });

    const url = `https://www.facebook.com/dialog/oauth?${params.toString()}`;

    return res.status(200).json({
      success: true,
      url,
    });
    ("");
  } catch (error) {
    return res.status(200).json({
      success: false,
      message: `Connect Instagram error: ${error}`,
    });
  }
};

export const instagramCallback = async (req, res) => {
  try {
    const { code, state, error } = req.query;
    if (error)
      return res
        .status(400)
        .json({ message: "instagram authorization failed" });
    const decoded = jwt.verify(state, JWT_SECRET);
    if (decoded.purpose !== "instagram-oauth" || !decoded.userId)
      return res.status(400).json({ message: "Invalid Oauth state" });

    const tokenResponse = await axios.get(
      `https://graph.facebook.com/${INSTAGRAM_GRAPH_VERSION}/oauth/access_token?`,
      {
        params: {
          client_id: INSTAGRAM_APP_ID,
          client_secret: INSTAGRAM_SECRET,
          redirect_uri: ISTAGRAM_REDIRECT_URL,
          code,
        },
        timeout: 15000,
      },
    );
    console.log("token response", tokenResponse);
    const userAccessToken = tokenResponse.data.access_token;

    const assignedAccounts = await axios.get(
      `https://graph.facebook.com/${INSTAGRAM_GRAPH_VERSION}/me/assigned_instagram_accounts`,
      {
        params: {
          fileds: "id username",
          access_token: userAccessToken,
        },
        timeout: 15000,
      },
    );
    const instagramAccounts = assignedAccounts.data.data;
    if (!instagramAccounts || instagramAccounts.length === 0) {
      console.error("No assigned instagram account found for this user");
      return res.redirect(`${FRONTEND_URL}/?instagram=error_no_account`);
    }

    const dynamicAccountID = instagramAccounts[0]?.id;
    if (!dynamicAccountID) {
      console.error(
        "target account payload lacks valid unique object id property",
      );
      return res.status(400).json({
        message: "Invalid payload layout from meta graph mapping parameters",
      });
    }
    const profile = await axios.get(
      `https://graph.facebook.com/${INSTAGRAM_GRAPH_VERSION}/${dynamicAccountID}`,
      {
        params: {
          fields: "id,username,name",
          access_token: userAccessToken,
        },
        timeout: 15000,
      },
    );
    const filter = {
      userId: decoded.userId,
      provider: "instagram",
      providerAccoundId: profile.data.id,
    };
    let connection = await Integration.findOne(filter).select(
      "+tokens.accessToken",
    );

    if (!connection) {
      connection = new Integration({
        ...filter,
        services: [],
        tokens: {},
      });
    }
    connection.services = [
      ...new Set([...(connection.services || []), "instagram"]),
    ];

    connection.account = {
      ...connection.account?.toObject?.(),
      username: profile.data.username,
      displayName: profile.data.name || profile.data.username,
    };
    connection.scopes = INSTAGRAM_SCOPES;
    if (userAccessToken)
      connection.tokens.accessToken = encrypt(userAccessToken);
    connection.tokens.expiresAt = null;

    connection.status = "connected";
    connection.connectedAt = new Date();
    await connection.save();

    return res.redirect(`${FRONTEND_URL}/integrations?instagram=connected`);
  } catch (error) {
    return res.status(500).json({
      message: `instagram callback error: ${error}`,
    });
  }
};

export const getIntegrations = async (req, res) => {
  try {
    const userId = req.user._id;
    const integration = await Integration.find({
      userId,
      status: "connected",
    }).select("-tokens");
    console.log(integration);
    const googleConnection = integration.find((i) => i.provider === "google");
    const instagramConnection = integration.find(
      (i) => i.provider === "instagram",
    );
    return res.status(200).json({
      success: true,
      integration: {
        gmail: {
          connected: googleConnection?.services?.includes("gmail") || false,
          email: googleConnection?.account?.email || null,
        },
        google_calender: {
          connected:
            googleConnection?.services.includes("google_calender") || false,
          email: googleConnection?.account?.email || null,
        },
        instagram: {
          connected:
            instagramConnection?.services.includes("instagram") || false,
          email: instagramConnection?.account?.username || null,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: `get integration error: ${error}`,
    });
  }
};

export const disconnectGoogle = async (req, res) => {
  try {
    const userId = req.user._id;
    const connection = await Integration.findOne({
      userId,
      provider: "google",
    });
    if (!connection)
      return res.status(400).json({
        success: false,
        message: "connection not found",
      });
    await Integration.deleteOne({ userId, _id: connection._id });
    return res.status(200).json({
      message: `google disconnected successfully!:`,
    });
  } catch (error) {
    return res.status(500).json({
      message: `google disconnected failed!: ${error}`,
    });
  }
};

export const disconnectInstagram = async (req, res) => {
  try {
    const userId = req.user._id;
    const connection = await Integration.findOne({
      userId,
      provider: "instagram",
    });
    if (!connection)
      return res.status(400).json({
        success: false,
        message: "connection not found",
      });
    await Integration.deleteOne({ userId, _id: connection._id });
    return res.status(200).json({
      message: `instagram disconnected successfully!:`,
    });
  } catch (error) {
    return res.status(500).json({
      message: `instagram disconnected failed!: ${error}`,
    });
  }
};
