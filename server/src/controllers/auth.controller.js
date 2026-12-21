import { registerUser as registerUserService, loginUser as loginUserService } from '../service/auth.service.js';
import { cookiesOptions } from '../config/config.js';
import { BadRequestError } from '../utils/errorHandler.js';
import wrapAsync from '../utils/tryCatchWrapper.js';

export const registerUser = wrapAsync(async (req, res) => {
    const { name, email, password } = req.body ?? {};
    if (!name || !email || !password) {
        throw new BadRequestError('Name, email, and password are required.');
    }

    const token = await registerUserService(name, email, password);
    res.cookie('accessToken', token, cookiesOptions);
    res.status(201).json({ success: true, message: 'User registered successfully' });
});

export const loginUser = wrapAsync(async (req, res) => {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
        throw new BadRequestError('Email and password are required.');
    }

    const token = await loginUserService(email, password);
    res.cookie('accessToken', token, cookiesOptions);
    res.status(200).json({ success: true, message: 'User logged in successfully' });
});
