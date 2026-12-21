import { nanoid } from 'nanoid';
import jwt from 'jsonwebtoken';

const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET is not defined in environment variables.');
    }
    return secret;
};

// Keep code generation behind a helper so services can choose the code length.
export const generateNanoId = (length) => {
    return nanoid(length);
};

export const signToken = (payload) => {
    return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
};

export const verifyToken = (token) => {
    return jwt.verify(token, getJwtSecret());
};

