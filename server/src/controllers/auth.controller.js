import { registerUser as registerUserService, loginUser as loginUserService } from '../service/auth.service.js';
import { cookiesOptions } from '../config/config.js';

export const registerUser = async (req, res) => {
    const { name, email, password } = req.body;
    try {
        // Create a new user
        const token = await registerUserService(name, email, password);
        res.cookie('accessToken', token, cookiesOptions); // Set cookie for 7 days
        res.status(201).json({ message: 'User registered successfully'});
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

export const loginUser = async (req, res) => {
    const { email, password } = req.body;
    try {
        // Find the user by email
        const token = await loginUserService(email, password);
        res.cookie('accessToken', token, cookiesOptions);
        res.status(200).json({ message: 'User logged in successfully' });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};
