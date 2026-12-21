import './src/config/env.js';
import express from 'express';
import cors from 'cors';
import connectDB from './src/config/mongoose.config.js';
import shortUrlRoutes from './src/routes/shortUrl.routes.js';
import { redirectFromShortUrl } from './src/controllers/shortUrl.controller.js';
import { errorHandler } from './src/utils/errorHandler.js';
import authRoutes from './src/routes/auth.routes.js';

const app = express();
const PORT = process.env.PORT || 8080;
const ALLOWED_ORIGINS = process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(',').map((origin) => origin.trim())
    : ['http://localhost:5173', 'http://127.0.0.1:5173'];

// Request flow: middleware -> route -> controller -> service -> DAO/model.
// Async route failures are passed to the error handler registered at the end.
// Parse JSON and form submissions before route handlers read req.body.
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Allow the local browser client to send its authentication cookie to the API.
app.use(cors({
    origin: ALLOWED_ORIGINS,
    credentials: true,
}));

// POST /api/create creates a short URL; the router owns the endpoint details.
app.use('/api/auth', authRoutes);
app.use('/api/create', shortUrlRoutes);

// GET /:id resolves a short code, increments its click count, then redirects.
app.get('/:id', redirectFromShortUrl);

// Keep error middleware last so errors from earlier middleware and routes reach it.
app.use(errorHandler);

const startServer = async () => {
    try {
        await connectDB();
        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    } catch (error) {
        console.error(`Failed to start server: ${error.message}`);
        process.exit(1);
    }
};

startServer();



