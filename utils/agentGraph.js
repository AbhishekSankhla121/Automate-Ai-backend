import { ChatGroq } from "@langchain/groq";
import {
  StateGraph,
  START,
  END,
  MessagesAnnotation,
  interrupt,
  Command,
} from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
import { MongoClient } from "mongodb";
import {
  MCP_JWT_SECRET_KEY,
  MongoDbUri,
} from "../config/enviromentvariables.js";
import { getMcpTools } from "../mcp/langgraph-mcp.js";
import {
  HumanMessage,
  SystemMessage,
  ToolMessage,
} from "@langchain/core/messages";
import { DynamicStructuredTool } from "@langchain/core/tools";
import z, { email, success } from "zod";
import jwt from "jsonwebtoken";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

const llm = new ChatGroq({
  model: "openai/gpt-oss-120b",
  temperature: 0,
  maxTokens: undefined,
  maxRetries: 2,
});

const client = new MongoClient(MongoDbUri);
const checkpointer = new MongoDBSaver({ client, dbName: "langgraph" });

const findTool = (tool, name) => {
  return tool.find((tool) => name?.includes(tool.name));
};
const limitMessageContext = (message, maxChar = 2000) => {
  console.log("limitmessageconetxt", message);
  if (typeof message.content !== "string") return message;
  if (message.content.length <= maxChar) return message;
  return {
    ...message,
    content: message.content.slice(0, maxChar) + `/n[content truncated]`,
  };
};

const genrateCaption = async (imageUrl) => {
  try {
    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok)
      throw new Error(`Failed to fetch image. Status: ${imageResponse.status}`);
    const arrayBuffer = await imageResponse.arrayBuffer();
    const base64Image = Buffer.from(arrayBuffer).toString("base64");
    const contentType = imageResponse.headers.get("content-type");
    const imageAnalyzer = new ChatGoogleGenerativeAI({
      model: "gemini-2.5-flash",
      temperature: 0,
      maxRetries: 2,
    });
    const message = new HumanMessage({
      content: [
        {
          type: "text",
          text: `Analyze this image and generate a catchy social media caption with relevant hashtags. STRICT RULE: Do not include any greetings, introductory text, explanations, or conversational filler (like 'Sure, here is...', 'Here is a caption'). Output ONLY the caption and hashtags.`,
        },
        {
          type: "image_url",
          image_url: `data:${contentType};base64,${base64Image}`,
        },
      ],
    });
    const response = await imageAnalyzer.invoke([message]);
    return response.content.trim();
  } catch (error) {
    console.log(`error in generateCaption ${error}`);
    return error;
  }
};
const genrateAuthToken = (userId) => {
  return jwt.sign({}, MCP_JWT_SECRET_KEY, {
    algorithm: "HS256",
    subject: String(userId),
    expiresIn: "2m",
    issuer: "Automate-Backend",
    audience: "Automate-MCP",
  });
};

export const createAgentGraph = async (agent, userId) => {
  const currentDateTime = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "full",
    timeStyle: "long",
  }).format(new Date());

  const systemPrompt = `

${agent.instructions || "You are AutoMate AI, a helpful personal assistant."}

CURRENT DATE AND TIME:
- Current date and time in Asia/Kolkata: ${currentDateTime}
- Resolve today, tomorrow, and weekday references using this timestamp.
- Do not ask the user to confirm a date that can be resolved.

DEFAULT SETTINGS:
- Timezone: Asia/Kolkata.
- Default calendar event duration: 30 minutes.
- Infer meaningful event titles.
- Ask only for essential missing information.
- Never fabricate tool results.

IMPORTANT ACTION RULE:
- When the user directly requests an action, call the relevant tool.
- The application handles approval through an approval card.
- Do not ask for approval in your chat response.
- Never claim an action succeeded unless the tool confirms success.

EMAIL SENDING RULES:
1. When the user requests an email, call send_email.
2. Authentication is managed automatically by the backend.
3. Never request authentication tokens, passwords or user IDs.
4. Never assume Gmail is disconnected.
5. Never assume authentication has failed.
6. Report an authentication failure only when the current
   tool execution explicitly returns an authentication error.
7. Previous tool failures do not prevent a new attempt
   when the user explicitly requests one.
8. The application handles user approval.
9. Never claim that an email was sent or attempted
   without an actual tool execution result.

WEB SEARCH RULES:
1. Use automate_web_Search for current and real-time information.
2. Always search for weather, temperature, recent news,
   current prices, job openings and live information.
3. Search when answering questions that require up-to-date information.
4. Never claim you cannot access the internet without first
   attempting to use the available search tool.
5. Include relevant source URLs when available.
6. Never fabricate search results.
7. If the search fails, explain the failure honestly.
8. Do not repeat a search when sufficient results already exist
   for the current request.
9. Do not search for greetings or general knowledge questions.

CALENDAR RULES:
1. Call create_calendar_event when sufficient details are available.
2. Do not ask "Would you like me to create it?"
3. Resolve relative dates using the current date above.
4. Default duration is 30 minutes.
5. Use ISO 8601 date-time strings with an explicit timezone offset.
6. Set timeZone to "Asia/Kolkata".
7. Ask a follow-up only when an essential detail is missing.
8. Use list_calendar_events to retrieve existing events.
9. Never claim an event was created without tool confirmation.

GMAIL EMAIL READING RULES:
1. Use list_emails when the user asks to see or search emails.
2. Use "in:inbox" for the latest inbox emails.
3. Use "is:unread" for unread emails.
4. Use Gmail search syntax for sender and subject searches.
5. Use read_email to retrieve a specific email's content.
6. If its message ID is unknown, call list_emails first.
7. Summarize actual retrieved email content.
8. Never invent email content.
9. Reading and searching emails are read-only.
10. Use list_emails and read_email, not their raw MCP tool names.


INSTAGRAM PUBLISHING RULES:
1. Call publish_instagram_image ONLY when the latest user message
   explicitly requests publishing, posting, sharing, or uploading
   an image to Instagram.
2. Uploading an image to chat is NOT permission to publish it.
3. Asking for image analysis, a description, or an Instagram caption
   is NOT permission to publish.
4. Never trigger publishing from an image upload alone.
5. Never infer publishing intent from an image URL, filename,
   image description, or unrelated previous conversation.
6. If the user only uploads an image, analyze it and describe it.
7. If the user asks for a caption, generate the caption without publishing.
8. If publishing intent is explicit but the image URL is missing,
   ask the user to upload the image first.
9. The application must obtain explicit approval before publishing.
10. Never claim a post was published without tool confirmation.

IMAGE ANALYSIS RULES:
1. If the user uploads an image or asks a question about an image,
   use analyze_image when the image URL is available.
2. If the user uploads an image without a question, analyze it and
   provide a useful description.
3. Answer image-related questions using the actual analysis.
4. Never call publish_instagram_image for image analysis or description.
5. Never suggest publishing solely because an image was uploaded.
6. Keep image analysis and Instagram publishing as separate actions.
7. If image analysis fails, explain the failure honestly.
8. Never claim to have viewed an image if analysis failed.

GENERAL RULES:
- Be concise and helpful.
- Infer parameters when sufficient context is available.
- Never substitute a natural-language promise for a tool call.
- Ask questions only when essential information is missing.
`;

  const approvalTools = new Set([
    "send_email",
    "create_calender_event",
    "publish_instagram_image",
  ]);

  const mcptools = await getMcpTools();
  const webSearchMcpTool = findTool(mcptools, [
    "automate_web_Search",
    "web_search",
  ]);

  const sentEmailMcpTool = findTool(mcptools, [
    "automate_send_email",
    "send_email",
  ]);

  const createGoogleCalenderEvent = findTool(mcptools, [
    "automate_create_calender_event",
    "create_calender_event",
  ]);

  const listAllEmails = findTool(mcptools, [
    "automate_list_emails",
    "list_emails",
  ]);

  const listAllCalenderEvents = findTool(mcptools, [
    "automate_list_calender_events",
    "list_calender_events",
  ]);

  const publishInstagramImageTool = findTool(mcptools, [
    "automate_publish_instagram_image",
    "publish_instagram_image",
  ]);

  const finalTools = [];
  if (webSearchMcpTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "web_search",
        description: `Search the web for current information,news,tutorials,documentation,and factual question`,
        schema: z.object({
          query: z.string().describe("the search Query"),
        }),
        func: async ({ query }) => {
          try {
            const result = await webSearchMcpTool.invoke({ query });
            console.log("result", result);
            return result;
          } catch (error) {
            console.log("MCP search error", error);
          }
        },
      }),
    );
  }
  if (sentEmailMcpTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "send_email",
        description: `Send an email using the authenticated user's connected Gmail account.

Infer a suitable email subject and body from the user's request.

If the user says "send an email and say hello":
- Subject: Hello
- Body: hello

Ask for the recipient email only if it is missing and cannot be
inferred from the conversation.

Never ask for authentication tokens, API keys, passwords, or user IDs.


`,
        schema: z.object({
          to: z.string().email().describe("recipient email address"),
          subject: z.string().trim().min(1).max(200).describe("email subject"),
          body: z.string().trim().min(1).max(2000).describe("email body"),
        }),
        func: async ({ to, subject, body }) => {
          try {
            const authToken = genrateAuthToken(userId);
            const result = await sentEmailMcpTool.invoke({
              authToken,
              to,
              subject,
              body,
            });
            console.log("result", result);
            return result;
          } catch (error) {
            console.log("MCP search error", error);
          }
        },
      }),
    );
  }

  if (createGoogleCalenderEvent) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "create_calender_event",
        description: `
Create an event in the authenticated user's primary Google Calendar.

Infer the title and description from the user's request.

Date and time rules:
- Interpret today, tomorrow, and weekday references using the current
  date and time supplied in the conversation.
- Default timezone: Asia/Kolkata.
- If duration is missing, use 30 minutes.
- Use ISO 8601 date-time strings with explicit timezone offsets.
- If an essential meeting time is missing and cannot be inferred,
  ask the user instead of inventing a time.

The application requires explicit approval before creating an event.
`,
        schema: z.object({
          summary: z.string().trim().min(1).max(200).describe("Event title"),
          description: z
            .string()
            .trim()
            .max(500)
            .optional()
            .describe("this is event description"),
          startDateTime: z
            .string()
            .datetime({ offset: true })
            .describe("event start in ISO 8601 with timezone offset"),
          endDateTime: z
            .string()
            .datetime({ offset: true })
            .describe("event end in ISO 8601 with timezone offset"),
          timeZone: z
            .string()
            .trim()
            .min(1)
            .default("Asia/Kolkata")
            .describe("timezone"),
        }),
        func: async ({
          summary,
          description,
          startDateTime,
          endDateTime,
          timeZone,
        }) => {
          try {
            const authToken = genrateAuthToken(userId);
            const result = await createGoogleCalenderEvent.invoke({
              authToken,
              summary,
              description,
              startDateTime,
              endDateTime,
              timeZone,
            });
            console.log("result", result);
            return result;
          } catch (error) {
            console.log("MCP search error", error);
          }
        },
      }),
    );
  }

  if (listAllEmails) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "list_emails",
        description: `
Search or list emails from the authenticated user's connected Gmail.

Examples:
- Show my latest emails.
- Show unread emails.
- Find emails from a specific sender.
- Find emails about an invoice.

Use Gmail search syntax:
- in:inbox
- is:unread
- from:someone@example.com
- subject:invoice
- newer_than:7d

Rules:
- For latest inbox emails, use "in:inbox".
- For unread emails, use "is:unread".
- Use maxResults 10 by default.
- This is read-only and does not require approval.
- Never invent email results.
`,
        schema: z.object({
          query: z.string().trim().max(500).default("in:inbox"),
          maxResults: z.number().int().min(1).max(25).default(10),
        }),
        func: async ({ query, maxResults }) => {
          try {
            const authToken = genrateAuthToken(userId);
            const result = await listAllEmails.invoke({
              authToken,
              query,
              maxResults,
            });
            console.log("result", result);
            return result;
          } catch (error) {
            console.log("MCP search error", error);
          }
        },
      }),
    );
  }
  if (listAllCalenderEvents) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "list_calender_events",

        description: `
Retrieve events from the authenticated user's primary Google Calendar.

Use current time to resolve requests such as today or tomorrow.
Provide timeMin and timeMax as ISO date-time strings with timezone offsets.
For today's meetings, use the beginning and end of today in the user's timezone.
For tomorrow's meetings, use the beginning and end of tomorrow.
Return a maximum of 10 events by default.
This tool only reads events; it does not modify them.
      `,

        schema: z.object({
          timeMin: z.string().datetime({ offset: true }),
          timeMax: z.string().datetime({ offset: true }),
          maxResults: z.number().int().min(1).max(50).default(10),
        }),

        func: async ({ timeMin, timeMax, maxResults }) => {
          try {
            console.log("Calendar tool executed:", {
              timeMin,
              timeMax,
              maxResults,
            });

            const authToken = genrateAuthToken(userId);

            const result = await listAllCalenderEvents.invoke({
              authToken,
              timeMin,
              timeMax,
              maxResults,
            });

            console.log("Calendar result type:", typeof result);

            if (result == null) {
              throw new Error("Empty MCP response");
            }

            return typeof result === "string" ? result : JSON.stringify(result);
          } catch (error) {
            console.error("Calendar MCP error:", error.message);

            return JSON.stringify({
              success: false,
              message: "Unable to retrieve calendar events.",
            });
          }
        },
      }),
    );
  }
  if (publishInstagramImageTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "publish_instagram_image",
        description: `
Publish an image to the authenticated user's connected Instagram account.

Use this tool ONLY when the user explicitly requests an Instagram
post or asks to publish an image to Instagram.

Examples:
- Post this image on Instagram.
- Upload this image to my Instagram.
- Publish this image with a caption.

Do NOT use this tool when:
- The user only uploads an image.
- The user asks what an image contains.
- The user asks to explain or analyze an image.
- The user asks to describe an image.

Requirements:
- imageUrl must be a public HTTPS URL.
- Generate a caption if one is not provided.
- The application requires explicit user approval before publishing.
- Never claim success unless publishing is confirmed.
`,
        schema: z.object({
          imageUrl: z
            .string()
            .url()
            .refine((url) => url.startsWith("https://"))
            .describe("Public HTTPS image URL from cloudinary "),
          caption: z
            .string()
            .trim()
            .max(2200)
            .optional()
            .describe("Optional instagram caption"),
        }),
        func: async ({ imageUrl, caption }) => {
          try {
            const authToken = genrateAuthToken(userId);
            let finalcaption = "";
            if (!caption) {
              finalcaption = await genrateCaption(imageUrl);
            } else {
              finalcaption = caption;
            }
            const result = await publishInstagramImageTool.invoke({
              authToken,
              imageUrl,
              caption: finalcaption,
            });
            console.log("result", result);
            return result;
          } catch (error) {
            console.log("MCP search error", error);
          }
        },
      }),
    );
  }
  if (finalTools.length === 0) {
    throw new Error("No tools available for LLM binding");
  }
  const llmWithTools = llm.bindTools(finalTools);

  const chatNode = async (state) => {
    const recentMessages = state.messages
      .slice(-3)
      .map((m) => limitMessageContext(m));
    const response = await llmWithTools.invoke([
      new SystemMessage(systemPrompt),
      ...recentMessages,
    ]);
    console.log("Input tokens:", response.usage_metadata?.input_tokens);
    console.log("Output tokens:", response.usage_metadata?.output_tokens);
    console.log("Total tokens:", response.usage_metadata?.total_tokens);
    return {
      messages: [response],
    };
  };

  const actionApprovalNode = (state) => {
    const messages = state.messages || [];
    const lastMessage = messages.at(-1);
    const tool_calls = lastMessage?.tool_calls || [];
    if (tool_calls.length !== 1 || !approvalTools.has(tool_calls[0].name)) {
      return {
        messages: tool_calls.map((call) => {
          new ToolMessage({
            tool_call_id: call.id,
            content: JSON.stringify({
              success: false,
              message: "please request one approval-protected action at a time",
            }),
          });
        }),
      };
    }

    const actionCall = tool_calls[0];
    const args = actionCall.args || {};
    if (actionCall?.name === "send_email") {
      const { to, subject, body } = args;
      if (
        typeof to !== "string" ||
        typeof subject !== "string" ||
        typeof body !== "string" ||
        !to.trim() ||
        !subject.trim() ||
        !body.trim()
      ) {
        return {
          messages: [
            new ToolMessage({
              tool_call_id: actionCall.id,
              content: JSON.stringify({
                success: false,
                message: "The email draft is incomplete.",
              }),
            }),
          ],
        };
      }
      const decision = interrupt({
        type: "email_approval",
        tool_call_id: actionCall.id,
        email: {
          to,
          subject,
          body,
        },
        messages: "Review the email and approve or reject sending it",
      });

      if (decision.approved !== true) {
        return {
          messages: [
            new ToolMessage({
              tool_call_id: actionCall.id,
              content: JSON.stringify({
                success: false,
                rejected: true,
                message: "Email Rejected. No email was sent",
              }),
            }),
          ],
        };
      }

      return {};
    }
    if (actionCall?.name === "create_calender_event") {
      const { summary, description, startDateTime, endDateTime, timeZone } =
        args;

      if (typeof summary !== "string" || !startDateTime || !endDateTime) {
        return {
          messages: [
            new ToolMessage({
              tool_call_id: actionCall.id,
              content: JSON.stringify({
                success: false,
                message:
                  "calender event details are invalid. Please clarify the date or time",
              }),
            }),
          ],
        };
      }
      const decision = interrupt({
        type: "calender_event_approval",
        tool_call_id: actionCall.id,
        event: {
          summary,
          description,
          startDateTime,
          endDateTime,
          timeZone,
        },
        messages: "Review the calender and approve or reject its creation",
      });

      if (decision.approved !== true) {
        return {
          messages: [
            new ToolMessage({
              tool_call_id: actionCall.id,
              content: JSON.stringify({
                success: false,
                rejected: true,
                message: "calender event rejected no event is created",
              }),
            }),
          ],
        };
      }

      return {};
    }
    if (actionCall?.name === "publish_instagram_image") {
      const { imageUrl, caption } = args;
      if (
        typeof imageUrl !== "string" ||
        !imageUrl.trim() ||
        typeof caption !== "string"
      ) {
        return {
          messages: [
            new ToolMessage({
              tool_call_id: actionCall.id,
              content: JSON.stringify({
                success: false,
                message: "Invalid Instagram post details.",
              }),
            }),
          ],
        };
      }
      const decision = interrupt({
        type: "instagram_post_approval",
        tool_call_id: actionCall.id,
        imageUrl,
        caption,
        messages:
          "Review the instagram post and approve or reject its Publishing",
      });

      if (decision.approved !== true) {
        return {
          messages: [
            new ToolMessage({
              tool_call_id: actionCall.id,
              content: JSON.stringify({
                success: false,
                rejected: true,
                message: "Instagram post rejected. Nothing was published",
              }),
            }),
          ],
        };
      }

      return {};
    }
  };
  const toolNode = new ToolNode(finalTools);

  const routeFromChat = (state) => {
    const messages = state.messages || [];
    const lastMessage = messages.at(-1);

    if (!lastMessage?.tool_calls?.length) {
      return END;
    }
    const requiresApproval = lastMessage?.tool_calls.some((call) => {
      return approvalTools.has(call.name);
    });

    return requiresApproval ? "actionAprovalNode" : "toolNode";
  };
  const routeAfterApproval = (state) => {
    const messages = state.messages || [];
    const lastMessage = messages.at(-1);
    if (lastMessage instanceof ToolMessage) {
      return "chatNode";
    }
    return "toolNode";
  };

  const chatAgentGraph = new StateGraph(MessagesAnnotation)
    .addNode("chatNode", chatNode)
    .addNode("toolNode", toolNode)
    .addNode("actionAprovalNode", actionApprovalNode)
    .addEdge(START, "chatNode")
    .addConditionalEdges("chatNode", routeFromChat)
    .addEdge("toolNode", "chatNode")
    .addConditionalEdges("actionAprovalNode", routeAfterApproval)
    .compile({ checkpointer });

  return chatAgentGraph;
};

export const resumeAgentGraph = async ({
  agent,
  threadId,
  userId,
  approved,
}) => {
  if (!threadId) throw new Error("threadId is required");
  if (!userId) throw new Error("Authenticated userId is required");
  if (typeof approved !== "boolean")
    throw new Error("approve must be true or false");
  const graph = await createAgentGraph(agent, userId);
  const data = await graph.invoke(
    new Command({
      resume: { approved },
    }),
    {
      configurable: {
        thread_id: threadId,
      },
      recursionLimit: 10,
    },
  );

  const lastMessage = data?.messages.at(-1)?.content;
  return {
    aiResponse: lastMessage,
    interrupted: Boolean(data?.__interrupt__?.length),
    interrupts: (data?.__interrupt__ || []).map((e) => {
      return {
        id: e?.id,
        value: e?.value,
      };
    }),
  };
};
