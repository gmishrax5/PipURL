import mongoose from 'mongoose';

// Open the MongoDB connection used by the model and DAO modules.
const connectDB = async () => {
    if (!process.env.MONGO_URI) {
        throw new Error('MONGO_URI is not defined in environment variables.');
    }
    await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB connected: ${mongoose.connection.host}`);
};

export default connectDB; 
