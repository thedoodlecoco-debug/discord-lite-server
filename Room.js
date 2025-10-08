import mongoose from "mongoose";

const schema = new mongoose.Schema({
  name: String,
  private: { type: Boolean, default: false },
});

export default mongoose.model("Room", schema);
