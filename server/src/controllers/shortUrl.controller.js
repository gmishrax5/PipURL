import { createShortUrlWithoutUser } from '../service/shortUrl.service.js';

import { getShortUrl } from '../dao/shortUrl.js';


export const createShortUrl = async (req, res) => {

    const { url } = req.body ?? {};


    try {
    
        const shortUrl = await createShortUrlWithoutUser(url);
    
        return res.status(201).send(`${process.env.APP_URL ?? ''}${shortUrl}`);
    
    } catch (error) {
    
        console.error('Could not create short URL:', error.message);
    
        return res.status(500).json({ error: 'Could not create short URL.' });
    
    }
}


export const redirectFromShortUrl = async (req, res) => {

    const {id} = req.params;
    const url = await getShortUrl(id);
    res.redirect(url.full_url);

}