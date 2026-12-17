import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
dotenv.config();
import connectDB from './src/config/mongoose.config.js';
import urlSchema from './src/models/shorturl.modelchem.js'; 
import shortUrlRoutes from './src/routes/shortUrl.routes.js';
import { redirectFromShortUrl } from './src/controllers/shortUrl.controller.js';


const app = express();

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

app.use(cors());


app.use('/api/create', shortUrlRoutes);



app.get('/:id', redirectFromShortUrl);






app.use((error, req, res, next) => {
    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({
            error: 'Invalid JSON request body. Property names and string values must use double quotes.'
        });
    }

    next(error);
});

app.listen(8080, () => {
    connectDB();
    console.log('Server is running on port 8080');
});



