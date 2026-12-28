import { MCPAdapter } from "@langchain/mcp-adapters";
import { McpServerUrl } from "../config/enviromentvariables.js";

export const adapter = new MCPAdapter({
  servers: {
    automate: { url:  McpServerUrl  },
  },
});




export const getMcpTools = async () => {
    try {
        const tools = await adapter.listTools();

        console.log(tools.map(tool => tool.name));

        return tools;

    } catch (error) {
        console.error("MCP Error:", error);
        throw error;

    } 
};
