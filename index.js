import express from "express"
import { ConnectDb } from "./config/connectToDatabase.js"
import { MongoDbUri, port } from "./config/enviromentvariables.js"
import cookieParser from "cookie-parser"
import cors from "cors"
import AuthRoute from "./routes/auth.route.js"
import "dotenv/config"

const app = express()
console.log(process.env.FRONTEND_URL)
app.use(express.json())
app.use(cookieParser())
app.use(cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));


app.use("/api/v1",AuthRoute)

app.listen(port,()=>{
  console.log(`backend service running on port`,port)
  ConnectDb(MongoDbUri)
})



// for vercel serverless deployment
export default app 