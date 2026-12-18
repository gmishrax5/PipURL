import urlSchema from "../models/shorturl.modelchem.js";

// DAO (data access) module: translate service requests into MongoDB operations.
export const saveShortUrl = async (shortUrl, longUrl, userId) => {
    
    try{
    const newUrl = new urlSchema({
    
        full_url: longUrl,
    
        short_url: shortUrl,


    
    });

    if(userId) {
        newUrl.user = userId;
    
    }
    
    await newUrl.save();
    }
    
    catch (error) {
        if ( error.code === 11000) {
            throw new ConflictError('Short URL already exists.');
        
        }
        throw new Error(error);
}};

export const getShortUrl = async (shortUrl) => {
    // Atomically fetch the destination and count this redirect as a click.
    return await urlSchema.findOneAndUpdate({ short_url: shortUrl }, { $inc: { clicks: 1 } }, { new: true });

}
