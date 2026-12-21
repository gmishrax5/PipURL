import User from "../models/user.model.js";
import { ConflictError } from "../utils/errorHandler.js";

export const findUserByEmail = async (email) => {
    const normalizedEmail = email.trim().toLowerCase();
    return User.findOne({ email: normalizedEmail });
};

export const findUserById = async (id) => {
    return User.findById(id).select("-password");
};

export const createUser = async (name, email, password) => {
    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
        throw new ConflictError("User already exists");
    }

    try {
        const newUser = new User({ name: name.trim(), email: normalizedEmail, password });
        await newUser.save();
        return newUser;
    } catch (error) {
        if (error?.code === 11000) {
            throw new ConflictError("User already exists");
        }
        throw error;
    }
};
