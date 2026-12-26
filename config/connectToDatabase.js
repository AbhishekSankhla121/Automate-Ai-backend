import mongoose from "mongoose";

export const ConnectDb=async(dbUri)=>{
    try {
        const {connection} = await mongoose.connect(dbUri)
        console.log(`database connect successfully at host`,connection.host)
    } catch (error) {
        console.log(`Error in connecting DB: ${error}`)
    }
}