import { firebaseapp } from "../config/firebase.js"
import { getAuth } from "firebase-admin/auth"
import { User } from "../Models/user.model.js"
import jwt from "jsonwebtoken"

let options 

if (process.env.FRONTEND_URL?.includes("localhost")) {
    // Local development
    options = {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: "/"
    };
} else {
    // Production (Vercel)
    options = {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: "/"
    };
}

export const login=async(req,res)=>{
    try {
        const {token:firbaseToken} = req.body
        console.log("firebase token",firbaseToken)
        if(!firbaseToken) return res.status(400).json({
            message: "token not found"
        })
      const decoded = await getAuth(firebaseapp).verifyIdToken(firbaseToken)
      const user = await User.findOneAndUpdate(
        {
            firebaseUid: decoded.uid
        },
        {
            $set:{
                name: decoded.name,
                email: decoded.email,
                profilePicture: decoded.picture
            },
            
            $setOnInsert:{
               firebaseUid: decoded.uid
            }
        },{
            upsert:true,
            returnDocument: "after"
        }
      )

      const token = jwt.sign({userID:user._id},process.env.JWT_SECRET,{ expiresIn:"7d"})
      res.cookie("token",token,options)

      return res.status(200).json(user)

    } catch (error) {
        return res.status(500).json({
            message:`login error:${error}`
        })
    }
}


export const logout = async(req,res)=>{
    try {
        res.clearCookie("token",options)
        return res.status(200).json({message:"user logout successfully!"})
    } catch (error) {
        return res.status(500).json({
            message:`logout error:${error}`
        })
    }
}


export const me=async(req,res)=>{
    try {
      const user = req.user
      return res.status(200).json(user)  
    } catch (error) {
                return res.status(500).json({
            message:`me error:${error}`
        })
    }
}