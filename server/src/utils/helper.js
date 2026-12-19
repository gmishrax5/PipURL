import { nanoid } from 'nanoid';
import jwt from 'jsonwebtoken';
import { cookiesOptions } from '../config/config.js';




// Keep code generation behind a helper so services can choose the code length.
export const generateNanoId = (length) => {
    return nanoid(length);
}


export const signToken = (payload) => {
return jwt.sign(payload, process.env.JWT_SECRET, cookiesOptions);
}


export const verifyToken = (token) => {
return jwt.verify(token, process.env.JWT_SECRET, cookiesOptions);}

