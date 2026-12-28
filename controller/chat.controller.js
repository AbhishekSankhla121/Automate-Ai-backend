import { Agent } from "../Models/agent.model.js"
import { createAgentGraph } from "../utils/agentGraph.js"
import { graph } from "../utils/chatGraph.js"
import {HumanMessage} from "@langchain/core/messages"

export const chat = async(req,res)=>{
    try {
        const {message} = req.body 
        if( !message) return res.status(404).json({message:"message fields is required"})
        const threadId = String(req.user._id)
        if(!threadId) return res.status(404).json({message:"User id not found as threadID"})
       const data =  await graph.invoke({
            messages:[
               new HumanMessage(message)
            ]
        },
            {
                configurable: { thread_id: threadId },
                recursionLimit: 5
            })
        const lastMessage = data.messages.at(-1)?.content
        return res.status(200).json({aiResponse:lastMessage})
    } catch (error) {
        console.log(error)
         return res.status(500).json({message:`chat controller error ${error}`})
    }
}


export const agentchat = async(req,res)=>{
    try {
        
        const {message,agent} = req.body 
        if( !message) return res.status(404).json({message:"message fields is required"})
        const threadId = String(req.user._id)
        if(!threadId) return res.status(404).json({message:"User id not found as threadID"})
        const existingAgent = await Agent.findOne({
        userId:req.user._id,
        name:agent
        })
        if(!existingAgent)return res.status(404).json({message:"Agent not found"})
            const graph =await createAgentGraph(existingAgent,req.user._id)
            const data =  await graph.invoke({
            messages:[
               new HumanMessage(message)
            ]
        },
            {
                configurable: { thread_id: threadId },
                recursionLimit: 5
            })
        const lastMessage = data.messages.at(-1)?.content
        return res.status(200).json({aiResponse:lastMessage})
    } catch (error) {
        console.log(error)
         return res.status(500).json({message:`chat controller error ${error}`})
    }
}