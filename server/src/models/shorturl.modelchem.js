import mongoose from 'mongoose';

// MongoDB document shape for one short-link mapping.
const shortUrlSchema = new mongoose.Schema({
    full_url: {
        type: String,
        required: true
    },
    // A unique index prevents two documents from claiming the same short code.
    short_url: {
        type: String,
        required: true,
        index: true,
        unique: true 
    },

    // Number of successful lookups; starts at zero for each new link.
    clicks:{
        type: Number,
        required: true,
        default: 0
    },
    // Optional owner reference for links created on behalf of a user.
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    }
});

const ShortUrl = mongoose.model('ShortUrl', shortUrlSchema);
export default ShortUrl;
