import { ChatGroq } from "@langchain/groq"
import { StateGraph, START, END, MessagesAnnotation } from "@langchain/langgraph";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
import { MongoClient } from "mongodb";
import { MongoDbUri } from "../config/enviromentvariables.js";

const llm = new ChatGroq({
    model: "openai/gpt-oss-120b",
    temperature: 0,
    maxTokens: undefined,
    maxRetries: 2,
})

const client = new MongoClient(MongoDbUri);
const checkpointer = new MongoDBSaver({ client, dbName: "langgraph" });

const chatNode = async(state)=>{
     const recentMessages= state.messages.slice(-4)
    const response = await llm.invoke(recentMessages)
    return{
        messages:[response]
    }
}

export const graph = new StateGraph(MessagesAnnotation)
  .addNode("chatNode", chatNode)
  .addEdge(START, "chatNode")
  .addEdge("chatNode", END)
  .compile({checkpointer});


