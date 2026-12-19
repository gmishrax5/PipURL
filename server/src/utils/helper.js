import { nanoid } from 'nanoid';
import jwt from 'jsonwebtoken';




// Keep code generation behind a helper so services can choose the code length.
export const generateNanoId = (length) => {
    return nanoid(length);
}


export const signToken = (payload) => {
    return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' });
}

export const verifyToken = (token) => {
return jwt.sign(payload, process.env.JWT_SECRET, cookie);}

