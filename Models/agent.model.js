import mongoose from "mongoose"

const AgentSchema = new mongoose.Schema({
        userId:{
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            requried: true,
        },
        name:{
            type: String,
            requried: true,
            unique: true,
        },
        knowledgeBase:{
            type: String,
            requried: true
        },
        instructions:{
            type: String,
            requried: true
        },
        tools:[
            {
                type:String,
                trim: true
            }
        ],
        isActive:{
            type: Boolean,
            default: true
        }
},{timestamps:true})

export const Agent = mongoose.model("Agent",AgentSchema)