import { getCustomShortUrl, saveShortUrl } from '../dao/shortUrl.js';
import { generateNanoId } from '../utils/helper.js';
import { BadRequestError, ConflictError } from '../utils/errorHandler.js';

const SLUG_REGEX = /^[a-zA-Z0-9_-]{3,30}$/;

const validateHttpUrl = (rawUrl) => {
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
        throw new BadRequestError('URL is required.');
    }

    let parsedUrl;
    try {
        parsedUrl = new URL(rawUrl.trim());
    } catch {
        throw new BadRequestError('Enter a valid URL starting with http:// or https://');
    }

    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new BadRequestError('Enter a valid URL starting with http:// or https://');
    }

    return parsedUrl.href;
};

const validateSlug = (slug) => {
    if (slug == null || slug === '') return null;
    if (typeof slug !== 'string' || !SLUG_REGEX.test(slug.trim())) {
        throw new BadRequestError('Custom slug must be 3-30 characters using letters, numbers, "-" or "_".');
    }
    return slug.trim();
};

const createShortUrlRecord = async (url, userId = null, slug = null) => {
    const normalizedUrl = validateHttpUrl(url);
    const normalizedSlug = validateSlug(slug);
    const shortUrl = normalizedSlug || generateNanoId(7);

    if (normalizedSlug) {
        const exists = await getCustomShortUrl(normalizedSlug);
        if (exists) {
            throw new ConflictError('Custom slug already exists.');
        }
    }

    await saveShortUrl(shortUrl, normalizedUrl, userId);
    return shortUrl;
};

export const createShortUrlWithoutUser = (url, slug = null) => {
    return createShortUrlRecord(url, null, slug);
};

export const createShortUrlWithUser = (url, userId, slug = null) => {
    return createShortUrlRecord(url, userId, slug);
};

