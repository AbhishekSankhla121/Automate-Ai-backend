import { Agent } from "../Models/agent.model.js"

export const createAgent=async(req,res)=>{
    try {
        
        const {name,knowledgeBase,instructions,tools} = req.body
        const userId = req.user?._id
        if(!name|| !knowledgeBase || !instructions || !tools) return res.status(400).json({messgae:"send all details"})
        if(!userId) return res.status(400).json({messgae:"User id not found"})
        const agent = await Agent.findOne({
        userId,
        name
        })
        if(agent)return res.status(400).json({message:"Agent's name should be unique!"})
        const result = await  Agent.create({
        name,knowledgeBase,instructions,tools,userId
        })
        return res.status(201).json({agent:result,message:"Agent created successfully!"})
    } catch (error) {
        return res.status(500).json({message:"error while creating agent",error})
    }
}

export const getAllAgent=async(req,res)=>{
    try {
         const userId = req.user?._id
        if(!userId) return res.status(400).json({messgae:"User id not found"})
        const result = await Agent.find({userId})
        return res.status(201).json({agent:result,message:"Agent found successfully!"})
    } catch (error) {
        return res.status(500).json({message:"error while finding agent",error})
    }
}

export const getAgentbyId=async(req,res)=>{
    try {
         const agentId = req.params.id
         if(!agentId) return res.status(400).json({messgae:"agent id not found"})
        const result = await Agent.findById(agentId)
        return res.status(201).json({agent:result,message:"Agent found successfully!"})
    } catch (error) {
        return res.status(500).json({message:"error while finding agent",error})
    }
}

export const deleteAgent=async(req,res)=>{
    try {
         const agentId = req.params.id
         if(!agentId) return res.status(400).json({messgae:"agent id not found"})
        const result = await Agent.findByIdAndDelete(agentId)
        return res.status(201).json({agent:result,message:"Agent found successfully!"})
    } catch (error) {
        return res.status(500).json({message:"error while delete agent",error})
    }
}