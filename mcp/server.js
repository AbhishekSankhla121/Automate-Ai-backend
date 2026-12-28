import * as z from "zod";
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { webSearchTool } from "./tools.js";


// all tools register here 
const registerTool=(server)=>{
    webSearchTool(server);
}

const handler=createMcpHandler(()=>{
    try {
        const server = new McpServer({
        name: "automate-ai-mcp-server",
        version: "1.0.0",
        });
        registerTool(server)
        console.log("MCP Server instance created");
        return server
    } catch (error) {
        console.error("MCP Server creation failed:", error);
        throw error;
    }

})

export const mcpHandler = toNodeHandler(handler);