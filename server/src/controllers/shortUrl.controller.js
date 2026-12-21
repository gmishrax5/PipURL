import { createShortUrlWithoutUser, createShortUrlWithUser } from '../service/shortUrl.service.js';
import { getShortUrl } from '../dao/shortUrl.js';
import { NotFoundError } from '../utils/errorHandler.js';
import wrapAsync from '../utils/tryCatchWrapper.js';

// HTTP adapter: read the submitted URL, call the service, and return the link.
// Persistence details stay in the DAO.
export const createShortUrl = wrapAsync(async (req, res) => {
    const { url, slug } = req.body ?? {};
    const shortCode = req.user?._id
        ? await createShortUrlWithUser(url, req.user._id, slug)
        : await createShortUrlWithoutUser(url, slug);

    const baseUrl = process.env.APP_URL ?? '';
    return res.status(201).json({ shortUrl: `${baseUrl}${shortCode}` });
});

// Resolve the short code through the DAO, then send the browser to its destination.
export const redirectFromShortUrl = wrapAsync(async (req, res) => {
    const { id } = req.params;
    const url = await getShortUrl(id);
    if (!url) {
        throw new NotFoundError('Short URL not found.');
    }
    return res.redirect(url.full_url);
});
