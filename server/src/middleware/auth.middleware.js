import { verifyToken } from '../utils/helper.js';
import { findUserById } from '../dao/user.dao.js';

const getAccessToken = (req) => {
    const cookieHeader = req.headers.cookie;
    if (!cookieHeader) return null;

    const cookie = cookieHeader
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith('accessToken='));
    if (!cookie) return null;

    try {
        return decodeURIComponent(cookie.slice('accessToken='.length));
    } catch {
        return null;
    }
};

const attachUserFromToken = async (req, token) => {
    const decoded = verifyToken(token);
    const user = await findUserById(decoded.id);
    if (!user) return false;

    req.user = user;
    return true;
};

export const authMiddleware = async (req, res, next) => {
    const token = getAccessToken(req);
    if (!token) {
        return res.status(401).json({
            success: false,
            error: 'Missing accessToken cookie. Log in and send the cookie with this request.',
        });
    }

    try {
        const authenticated = await attachUserFromToken(req, token);
        if (!authenticated) {
            return res.status(401).json({
                success: false,
                error: 'Access token is valid, but its user was not found.',
            });
        }
        return next();
    } catch {
        return res.status(401).json({
            success: false,
            error: 'Invalid or expired accessToken.',
        });
    }
};

export const optionalAuthMiddleware = async (req, res, next) => {
    const token = getAccessToken(req);
    if (!token) return next();

    try {
        const authenticated = await attachUserFromToken(req, token);
        if (!authenticated) {
            return res.status(401).json({
                success: false,
                error: 'Unauthorized: User not found',
            });
        }
        return next();
    } catch {
        return res.status(401).json({
            success: false,
            error: 'Unauthorized: Invalid token',
        });
    }
};
