import registerUser from "../models/user.model.js";
import { ConflictError } from "../utils/errorHandler.js";


export const findUserByEmail = async (email) => {
    try {
        const user = await registerUser.findOne({ email });
        return user;

    } catch (error) {
        throw new Error('Error finding user by email: ' + error.message);
    }
};


export const findUserById = async (id) => {
    try {
        const user = await registerUser.findById(id);
        return user;
    } catch (error) {
        throw new Error('Error finding user by ID: ' + error.message);
    }
};  

export const createUser = async (name, email, password) => {
    try {
        const existingUser = await registerUser.findOne({ email });
        if (existingUser) {
            throw new ConflictError('User already exists');
        }
    
        const newUser = new registerUser({ name, email, password });

        await newUser.save();
        
        return newUser;

    } 
    
    catch (error) {
        throw new Error('Error creating user: ' + error.message);
    }
};
