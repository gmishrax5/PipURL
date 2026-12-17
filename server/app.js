import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
dotenv.config();
import connectDB from './src/config/mongoose.config.js';
import urlSchema from './src/models/shorturl.modelchem.js'; 
import shortUrlRoutes from './src/routes/shortUrl.routes.js';
import { redirectFromShortUrl } from './src/controllers/shortUrl.controller.js';
import { errorHandler } from './src/utils/errorHandler.js';

const app = express();

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

app.use(cors());


app.use('/api/create', shortUrlRoutes);



app.get('/:id', redirectFromShortUrl);



app.use( errorHandler );






app.listen(8080, () => {
    connectDB();
    console.log('Server is running on port 8080');
});



