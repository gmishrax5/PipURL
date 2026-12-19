import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import connectDB from './src/config/mongoose.config.js';
import urlSchema from './src/models/shorturl.modelchem.js'; 
import shortUrlRoutes from './src/routes/shortUrl.routes.js';
import { redirectFromShortUrl } from './src/controllers/shortUrl.controller.js';
import { errorHandler } from './src/utils/errorHandler.js';
import authRoutes from './src/routes/auth.routes.js';

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });

const app = express();

// Request flow: middleware -> route -> controller -> service -> DAO/model.
// Async route failures are passed to the error handler registered at the end.
// Parse JSON and form submissions before route handlers read req.body.
app.use(express.json());

app.use(express.urlencoded({ extended: true }));

// Allow browser clients on other origins to call this API.
app.use(cors());


// POST /api/create creates a short URL; the router owns the endpoint details.
app.use("/api/auth", authRoutes);
app.use('/api/create', shortUrlRoutes);



// GET /:id resolves a short code, increments its click count, then redirects.
app.get('/:id', redirectFromShortUrl);



// Keep error middleware last so errors from earlier middleware and routes reach it.
app.use( errorHandler );






app.listen(8080, () => {
    // Start listening; connectDB initializes the MongoDB connection.
    connectDB();
    console.log('Server is running on port 8080');
});



