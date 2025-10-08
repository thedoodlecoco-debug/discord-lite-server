import express from "express";
import http from "http";
import { Server } from "socket.io";
import mongoose from "mongoose";
import cors from "cors";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import authRoutes from "./routes/auth.js";
import User from "./models/User.js";
import Room from "./models/Room.js";
import Message from "./models/Message.js";

dotenv.config();
const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

app.use(express.json());
app.use(cors());
app.use("/auth", authRoutes);

mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("✅ Mongo connected"))
  .catch((err) => console.error(err));

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next();
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = payload.id;
    next();
  } catch {
    next();
  }
});

io.on("connection", (socket) => {
  console.log("socket connected:", socket.id);

  socket.on("joinRoom", async ({ roomId }) => {
    socket.join(roomId);
    const history = await Message.find({ room: roomId })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("author", "username");
    socket.emit("roomHistory", history.reverse());
  });

  socket.on("sendMessage", async ({ roomId, content }) => {
    if (!socket.userId) return;
    const msg = new Message({
      room: roomId,
      author: socket.userId,
      content,
    });
    await msg.save();
    const populated = await msg.populate("author", "username");
    io.to(roomId).emit("newMessage", populated);
  });

  socket.on("disconnect", () => {
    console.log("socket disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
