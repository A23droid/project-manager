import mongoose from 'mongoose'

const connectDB = async() => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("✅ Mongo DB Connected");
        
    } catch (error) {
        console.log("❌ MongoDB Connection Error", error);
        process.exit(1); // If no connection, stop everything        
    }
}


export default connectDB