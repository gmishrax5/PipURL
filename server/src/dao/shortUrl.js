import urlSchema from "../models/shorturl.modelchem.js";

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

}}
catch (error) {
    throw new Error('Could not save short URL.');
}

export const getShortUrl = async (shortUrl) => {
    return await urlSchema.findOneAndUpdate({ short_url: shortUrl }, { $inc: { clicks: 1 } }, { new: true });

}