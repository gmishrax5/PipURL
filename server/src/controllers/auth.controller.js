import { registerUser as registerUserService, loginUser as loginUserService } from '../service/auth.service.js';


export const registerUser = async (req, res) => {
    const { name, email, password } = req.body;
    try {
        // Create a new user
        const token = await registerUserService(name, email, password);
        res.status(201).json(token);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

export const loginUser = async (req, res) => {
    const { email, password } = req.body;
    try {
        // Find the user by email
        const token = await loginUserService(email, password);
        res.status(200).json({ token });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};
