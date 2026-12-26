import jwt from "jsonwebtoken"
import { User } from "../Models/user.model.js"

export const protect=async(req,res,next)=>{
try {
    const token = req.cookies.token
    if(!token) return res.status(404).json({
        message:"unable to find token in cookie in middleware, unauthorized"
    })
    const data = jwt.verify(token,process.env.JWT_SECRET)
    const user = await User.findById(data.userID)
    if(!user)return res.status(404).json({
        message:"User not found"
    })
    req.user=user
    next()
} catch (error) {
    return res.status(500).json({message:"error in auth middleware",error})
}
}