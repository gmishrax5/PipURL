import mongoose, { type Model, Schema, type Types } from 'mongoose';

export interface IShortUrl {
  full_url: string;
  short_url: string;
  clicks: number;
  user?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

type ShortUrlModel = Model<IShortUrl>;

// MongoDB schema for storing each shortened link and its click count
const shortUrlSchema = new Schema<IShortUrl, ShortUrlModel>(
  {
    full_url: {
      type: String,
      required: true,
    },
    // Unique index prevents two links from using the same short code
    short_url: {
      type: String,
      required: true,
      unique: true,
    },
    // Counts how many times this short link has been visited
    clicks: {
      type: Number,
      required: true,
      default: 0,
    },
    // Optional owner ID when the link is created by a logged-in user
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
  },
  { timestamps: true }
);

const ShortUrl = mongoose.model<IShortUrl, ShortUrlModel>('ShortUrl', shortUrlSchema);

export default ShortUrl;
