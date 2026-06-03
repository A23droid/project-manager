import express from "express";
import cors from "cors"
import cookieParser from "cookie-parser";
const app = express();

// basic configuration
app.use(express.json({limit : "16kb"}))
app.use(express.urlencoded({extended: "true", limit: "16kb"}))
app.use(express.static("public")); // name of the folder
app.use(cookieParser())
// cors configurations
app.use(cors({
    origin: process.env.CORS_ORIGIN?.split(",") || "http://localhost:5173", // vite app
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"]
}))

// import the routes
import healthCheckRouter from "./routes/healthcheck.routes.js"
import authRouter from "./routes/auth.routes.js"
import projectRouter from "./routes/project.routes.js"

app.use("/api/v1/healthcheck", healthCheckRouter)
app.use("/api/v1/auth", authRouter) // prd mentioned /api/v1/auth/register
app.use("/api/v1/projects", projectRouter)

app.get('/', (req, res) => {
    res.send('Home page :)')
})

app.get('/instagram', (req, res) => {
  res.send('This is insta')
})

export default app;