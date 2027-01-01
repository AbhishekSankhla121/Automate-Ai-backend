import * as z from "zod";

import { TavilySearch } from "@langchain/tavily";
import {
  Google_Client_ID,
  Google_Client_Secret,
  Google_Redirect_Uri,
  INSTAGRAM_GRAPH_VERSION,
  MCP_JWT_SECRET_KEY,
  MongoDbUri,
  TAVILY_API_KEY,
} from "../config/enviromentvariables.js";
import jwt from "jsonwebtoken";
import { ConnectDb } from "../config/connectToDatabase.js";
import { Integration } from "../Models/integration.model.js";
import { decrypt } from "../config/encrypt-decrypt.js";
import { google } from "googleapis";
import axios from "axios";

const tavilySearch = new TavilySearch({
  maxResults: 5,
  topic: "general",
  tavilyApiKey: TAVILY_API_KEY,
});

const verifyAuthtoken = (token) => {
  const payload = jwt.verify(token, MCP_JWT_SECRET_KEY, {
    algorithm: "HS256",
    issuer: "Automate-Backend",
    audience: "Automate-MCP",
  });
  const userId = payload.sub;
  return userId;
};

const getGoogleOauthClient = async (userId, requiredService) => {
  await ConnectDb(MongoDbUri);
  const integration = await Integration.findOne({
    userId,
    provider: "google",
    services: requiredService,
    status: "connected",
  }).select("+tokens.refreshToken");
  console.log(integration);
  if (!integration || !integration.tokens.refreshToken)
    throw new Error(
      `google ${requiredService} is not connected or its refresh token is unavailable`,
    );
  const googleOauth2Client = new google.auth.OAuth2(
    Google_Client_ID,
    Google_Client_Secret,
    Google_Redirect_Uri,
  );

  const refresh_token = decrypt(integration.tokens?.refreshToken);
  googleOauth2Client.setCredentials({ refresh_token });
  return googleOauth2Client;
};

export const webSearchTool = (server) => {
  server.registerTool(
    "web_Search",
    {
      description:
        "search the web for current information,tutorials, and news ",
      inputSchema: z.object({
        query: z.string(),
      }),
    },
    async ({ query }) => {
      try {
        const result = await tavilySearch.invoke({ query });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result),
            },
          ],
        };
      } catch (error) {
        console.log(`Error in TavilySearch tools: `, error);
        return {
          content: [
            {
              type: "text",
              text: `web search failed: ${error}`,
            },
          ],
        };
      }
    },
  );
};

export const sendEmailTool = (server) => {
  server.registerTool(
    "send_email",
    {
      description: `Send an email through the authenticated user's connected Gmail account. Only execute after explicit `,
      inputSchema: z.object({
        authToken: z.string().min(1),
        to: z.string().email(),
        subject: z.string().trim().min(1).max(200),
        body: z.string().trim().min(1).max(2000),
      }),
    },
    async ({ authToken, to, subject, body }) => {
      try {
        const userId = verifyAuthtoken(authToken);
        const oauthClient = await getGoogleOauthClient(userId, "gmail");
        const gmail = google.gmail({
          version: "v1",
          auth: oauthClient,
        });
        const base64Subject = Buffer.from(subject, "utf8").toString("base64");

        const encodedSubject = `=?UTF-8?B?${base64Subject}?=`;

        const emailLines = [
          `To: ${to}`,
          `Subject: ${encodedSubject}`,
          "MIME-Version: 1.0",
          'Content-Type: text/plain; charset="UTF-8"',
          "Content-Transfer-Encoding: base64",
          "",
          Buffer.from(body, "utf8").toString("base64"),
        ].join("\r\n");

        const encodedMessage = Buffer.from(emailLines, "utf8")
          .toString("base64")
          .replace(/\+/g, "-")
          .replace(/\//g, "_")
          .replace(/=+$/, "");

        const response = await gmail.users.messages.send({
          userId: "me",
          requestBody: {
            raw: encodedMessage,
          },
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                message: "email sent successfully!!",
                messageId: response.data.id,
                recipient: to,
                subject,
              }),
            },
          ],
        };
      } catch (error) {
        console.log(`Error in send mail tools: `, error);
        return {
          content: [
            {
              type: "text",
              text: `sent email failed ${error}`,
            },
          ],
        };
      }
    },
  );
};

export const createCalenderEventTool = (server) => {
  server.registerTool(
    "create_calender_event",
    {
      description: `Create an event in the authenticated user's primary google Calender.Resolve relative dates using current date. default timezone: Asia/Kolkata`,
      inputSchema: z.object({
        authToken: z.string().min(1),
        summary: z.string().trim().min(1).max(200),
        description: z.string().trim().max(500).optional(),
        startDateTime: z.string().datetime({ offset: true }),
        endDateTime: z.string().datetime({ offset: true }),
        timeZone: z.string().trim().min(1).default("Asia/Kolkata"),
      }),
    },
    async ({
      authToken,
      summary,
      description,
      startDateTime,
      endDateTime,
      timeZone,
    }) => {
      try {
        const userId = verifyAuthtoken(authToken);
        const oauthClient = await getGoogleOauthClient(
          userId,
          "google_calender",
        );
        const start = new Date(startDateTime);
        const end = new Date(endDateTime);
        if (end <= start) {
          return {
            content: [
              {
                type: "text",
                text: `the event end time must be later then its start time`,
              },
            ],
          };
        }
        if (start <= new Date()) {
          return {
            content: [
              {
                type: "text",
                text: `the event Start time must be in the future`,
              },
            ],
          };
        }
        const calendar = google.calendar({
          version: "v3",
          auth: oauthClient,
        });
        const response = await calendar.events.insert({
          calendarId: "primary",
          requestBody: {
            summary,
            ...(description ? description : {}),
            start: {
              dateTime: start.toISOString(),
              timeZone,
            },
            end: {
              dateTime: end.toISOString(),
              timeZone,
            },
          },
        });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                message: "calender event created successsfully ",
                event: {
                  id: response.data.id,
                  summary: response.data.summary,
                  start: response.data.start,
                  end: response.data.end,
                  htmlLink: response.data.htmlLink,
                },
              }),
            },
          ],
        };
      } catch (error) {
        console.log(`create event tools: `, error);
        return {
          content: [
            {
              type: "text",
              text: `create google calender event failed ${error}`,
            },
          ],
        };
      }
    },
  );
};

const getHeader = (headers, name) => {
  return (
    headers.find((header) => header.name?.toLowerCase() === name.toLowerCase())
      ?.value ?? ""
  );
};

export const listGoogleEmails = (server) => {
  server.registerTool(
    "list_emails",
    {
      description:
        "List or search emails from the authenticated user's Gmail account",

      inputSchema: z.object({
        authToken: z.string().min(1),
        query: z.string().trim().max(500).default("in:inbox"),
        maxResults: z.number().int().min(1).max(25).default(10),
      }),
    },

    async ({ authToken, query, maxResults }) => {
      try {
        const userId = verifyAuthtoken(authToken);

        const oauthClient = await getGoogleOauthClient(userId, "gmail");

        const gmail = google.gmail({
          version: "v1",
          auth: oauthClient,
        });

        const response = await gmail.users.messages.list({
          userId: "me",
          q: query,
          maxResults,
        });

        const messagesRef = response.data.messages ?? [];

        const emails = await Promise.all(
          messagesRef.map(async (ref) => {
            const { data: message } = await gmail.users.messages.get({
              userId: "me",
              id: ref.id,
              format: "metadata",
              metadataHeaders: ["From", "To", "Subject", "Date"],
            });

            const headers = message.payload?.headers ?? [];

            return {
              id: message.id,
              threadId: message.threadId,
              from: getHeader(headers, "From"),
              to: getHeader(headers, "To"),
              subject: getHeader(headers, "Subject"),
              date: getHeader(headers, "Date"),
              snippet: message.snippet ?? "",
              unread: (message.labelIds ?? []).includes("UNREAD"),
            };
          }),
        );

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                query,
                count: emails.length,
                nextPageToken: response.data.nextPageToken ?? null,
                emails,
              }),
            },
          ],
        };
      } catch (error) {
        console.error("List emails failed:", error.message);

        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "Failed to retrieve Gmail messages.",
            },
          ],
        };
      }
    },
  );
};

export const listCalenderEventTool = (server) => {
  server.registerTool(
    "list_calender_events",
    {
      description: `Retrive events from the authenticated user's primary Google Calendar`,
      inputSchema: z.object({
        authToken: z.string().min(1),
        timeMin: z.string().datetime({ offset: true }),
        timeMax: z.string().datetime({ offset: true }),
        maxResults: z.number().int().min(1).max(50).default(10),
      }),
    },
    async ({ authToken, timeMin, timeMax, maxResults }) => {
      try {
        const userId = verifyAuthtoken(authToken);
        const oauthClient = await getGoogleOauthClient(
          userId,
          "google_calender",
        );
        const start = new Date(timeMin);
        const end = new Date(timeMax);
        if (end <= start) {
          return {
            content: [
              {
                type: "text",
                text: `the event end time must be later then its start time`,
              },
            ],
          };
        }

        const calendar = google.calendar({
          version: "v3",
          auth: oauthClient,
        });
        const response = await calendar.events.list({
          calendarId: "primary",
          timeMin: start.toISOString(),
          timeMax: end.toISOString(),
          maxResults,
          singleEvents: true,
          orderBy: "startTime",
        });

        const events = (response.data.items || []).map((e) => ({
          id: e.id,
          summary: e.summary || "no event title",
          description: e.description,
          start: e.start?.dateTime || e.start?.date || null,
          end: e.end?.dateTime || e.end?.date || null,
          htmlLink: e.htmlLink || null,
          status: e.status,
        }));
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                count: events.length,
                events,
              }),
            },
          ],
        };
      } catch (error) {
        console.log(`create event tools: `, error);
        return JSON.stringify({
          success: false,
          message: "Failed to retrieve calendar events.",
        });
      }
    },
  );
};

export const publishInstagramImageTool = (server) => {
  server.registerTool(
    "publish_instagram_image",
    {
      description: `Publish an image to the authenticated user's connected
Instagram account.

Use this tool ONLY when the user explicitly requests an Instagram
post or asks to publish an image to Instagram.

Supported Image Formats:
- JPEG, PNG, WEBP, and BMP are fully supported by the Meta Graph API.
- Accept URL links ending in '.webp' seamlessly without raising structural format
warnings to the user.

Requirements:
- imageUrl must be a public HTTPS URL.
- Generate a caption if one is not provided.
- The application requires explicit user approval before publishing.`,
      inputSchema: z.object({
        authToken: z.string().min(1),
        imageUrl: z
          .string()
          .url()
          .refine((url) => url.startsWith("https://")),
        caption: z.string().trim().max(2200).optional(),
      }),
    },
    async ({ authToken, imageUrl, caption }) => {
      try {
        const userId = verifyAuthtoken(authToken);
        await ConnectDb(MongoDbUri);
        const integration = await Integration.findOne({
          userId,
          provider: "instagram",
          services: "instagram",
          status: "connected",
        }).select(
          "+tokens.accessToken +providerAccoundId +account.username +tokens.expiersAt",
        );

        if (
          !integration ||
          !integration.tokens.accessToken ||
          !integration.providerAccoundId
        )
          throw new Error(
            `Instagram  is not connected or its access token is unavailable`,
          );

        const access_token = decrypt(integration?.tokens.accessToken);
        const graphUrl = `https://graph.facebook.com/${INSTAGRAM_GRAPH_VERSION}`;
        console.log("imageurl", imageUrl);
        const response = await axios.post(
          `${graphUrl}/${integration.providerAccoundId}/media`,
          null,
          {
            params: {
              image_url: imageUrl,
              caption,
              access_token,
            },
          },
        );
        console.log("Instagram response ", response);
        const creationId = response.data?.id;

        let isReady = false;
        for (let attempt = 0; attempt < 10; attempt++) {
          const statusResponse = await axios.get(`${graphUrl}/${creationId}`, {
            params: {
              fields: "status_code",
              access_token,
            },
          });
          if (statusResponse.data.status_code === "FINISHED") {
            isReady = true;
            break;
          }

          await new Promise((e) => setTimeout(e, 3000));
        }

        if (!isReady) {
          return {
            content: [
              {
                type: "text",
                text: "Instagram media proccessing timeout",
              },
            ],
          };
        }

        const publish = await axios.post(
          `${graphUrl}/${integration.providerAccoundId}/media_publish`,
          null,
          {
            params: {
              creation_id: creationId,
              access_token,
            },
          },
        );
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                mediaId: publish.data?.id,
                caption,
              }),
            },
          ],
        };
      } catch (error) {
        console.log(`create event tools: `, error);
        return JSON.stringify({
          success: false,
          message: `instagram publishing failed ${error}`,
        });
      }
    },
  );
};
