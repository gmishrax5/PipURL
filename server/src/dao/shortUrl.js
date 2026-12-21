import ShortUrl from "../models/shorturl.modelchem.js";
import { ConflictError } from "../utils/errorHandler.js";

// DAO (data access) module: translate service requests into MongoDB operations.
export const saveShortUrl = async (shortUrl, longUrl, userId) => {
    try {
        const newUrl = new ShortUrl({
            full_url: longUrl,
            short_url: shortUrl,
            ...(userId ? { user: userId } : {}),
        });

        await newUrl.save();
    } catch (error) {
        if (error?.code === 11000) {
            throw new ConflictError('Short URL already exists.');
        }
        throw error;
    }
};

export const getShortUrl = async (shortUrl) => {
    // Atomically fetch the destination and count this redirect as a click.
    return ShortUrl.findOneAndUpdate(
        { short_url: shortUrl },
        { $inc: { clicks: 1 } },
        { new: true }
    );
};

export const getCustomShortUrl = async (slug) => {
    return ShortUrl.findOne({ short_url: slug }).lean();
};
