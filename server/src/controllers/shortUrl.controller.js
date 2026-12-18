import { createShortUrlWithoutUser } from '../service/shortUrl.service.js';
import { getShortUrl } from '../dao/shortUrl.js';
import wrapAsync from '../utils/tryCatchWrapper.js';

export const createShortUrl = wrapAsync(async (req, res) => {

    const { url } = req.body ?? {};
        const shortUrl = await createShortUrlWithoutUser(url);
        return res.status(201).send(`${process.env.APP_URL ?? ''}${shortUrl}`);
    } )
    

export const redirectFromShortUrl = wrapAsync(async (req, res) => {
    const {id} = req.params;
    const url = await getShortUrl(id);
    if (!url) throw new Error('Short URL not found.');
    res.redirect(url.full_url);

});
