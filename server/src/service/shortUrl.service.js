import { saveShortUrl } from '../dao/shortUrl.js';
import { generateNanoId } from '../utils/helper.js';
import shortUrlSchema from '../models/shorturl.modelchem.js';


    // Anonymous-link flow: generate a code, check that a URL was provided, persist the mapping,
    // and return the code for the controller's response.
    export const createShortUrlWithoutUser = async (url) => {
        const shortUrl = await generateNanoId(7);
        
        if(!url) {
            throw new BadRequestError('URL is not generated');
        }

        await saveShortUrl(shortUrl, url);
        return shortUrl;
};


    // Authenticated-link variant; userId associates the new mapping with its owner.
    export const createShortUrlWithUser = async (url, userId) => {
        const shortUrl = await generateNanoId(7);
        await saveShortUrl(shortUrl, url, userId);
        return shortUrl;
};

