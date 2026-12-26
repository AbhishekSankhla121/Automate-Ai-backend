import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    firebaseUid:{
        type:String,
        required:[true,"firebase id required"],
        unique: true
    },
    name:{
        type: String,
        required: true,
        trim:true
    },
    email:{
        type: String,
        required:true,
        unique: true,
        lowercase:true,
        trim:true
    },
    profilePicture:{
        type:String,
        default:""
    }
},{
    timestamps:true
})


export const User = mongoose.model("User",userSchema)