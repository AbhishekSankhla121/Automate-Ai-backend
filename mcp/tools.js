import * as z from "zod";

import { TavilySearch } from "@langchain/tavily";
import { TAVILY_API_KEY } from "../config/enviromentvariables.js";

const tavilySearch= new TavilySearch({
  maxResults: 5,
  topic: "general",
  tavilyApiKey: TAVILY_API_KEY
});

export const webSearchTool=(server)=>{
    server.registerTool(
        "web_Search",
        {
            description:"search the web for current information,tutorials, and news ",
            inputSchema:z.object(
                {
                    query: z.string()
                }
            )
        },
        async ({query})=>{
            try {
                const result = await tavilySearch.invoke({ query });
                return {
                    content:[
                        {
                            type: "text",
                            text: JSON.stringify(result)
                        }
                    ]
                }
            } catch (error) {
                console.log(`Error in TavilySearch tools: `,error)
                return {
                    content:[
                        {
                            type: "text",
                            text: "web search failed"
                        }
                    ]
                }
            }
        }
    )
}
