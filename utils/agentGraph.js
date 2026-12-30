import { ChatGroq } from "@langchain/groq";
import {
  StateGraph,
  START,
  END,
  MessagesAnnotation,
} from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
import { MongoClient } from "mongodb";
import { MongoDbUri } from "../config/enviromentvariables.js";
import { getMcpTools } from "../mcp/langgraph-mcp.js";
import { SystemMessage } from "@langchain/core/messages";
import { DynamicStructuredTool } from "@langchain/core/tools";
import z from "zod";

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
const limitMessageContext = (message, maxChar = 4000) => {
  if (typeof message.content !== "string") return message;
  if (message.content.length <= maxChar) return message;
  return {
    ...message,
    content: message.content.slice(0, maxChar) + `/n[content truncated]`,
  };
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
1. Call send_email when the required details are available.
2. Ask for the recipient only when it is missing and cannot be inferred.
3. Never ask for passwords, tokens, API keys, or user IDs.
4. The application requests approval before sending.
5. Never claim an email was sent without tool confirmation.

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

  if (finalTools.length === 0) {
    throw new Error("No tools available for LLM binding");
  }
  const llmWithTools = llm.bindTools(finalTools);

  const chatNode = async (state) => {
    const recentMessages = state.messages
      .slice(-4)
      .map((m) => limitMessageContext(m));
    const response = await llmWithTools.invoke([
      new SystemMessage(systemPrompt),
      ...recentMessages,
    ]);
    console.log("LLM Response:", response.content);
    console.log("Tool Calls:", response.tool_calls);
    return {
      messages: [response],
    };
  };

  const actionApprovalNode = () => {};
  const toolNode = new ToolNode(finalTools);

  const routeFromChat = (state) => {
    const messages = state.messages || [];
    const lastMessage = messages.at(-1);

    console.log("Last message:", lastMessage);
    console.log("Tool calls:", lastMessage?.tool_calls);

    if (!lastMessage?.tool_calls?.length) {
      return END;
    }
    const requiresApproval = lastMessage?.tool_calls.some((call) => {
      return approvalTools.has(call.name);
    });

    return requiresApproval ? "actionAprovalNode" : "toolNode";
  };
  const routeAfterApproval = (state) => {};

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
