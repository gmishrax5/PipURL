import type { Types } from 'mongoose';
import ShortUrl, { type IShortUrl } from '../models/shortUrl.model.js';
import { AppError, ConflictError, isDuplicateKeyError, NotFoundError } from '../utils/errors.js';
import { generateShortCode } from '../utils/helper.js';

const MAX_CODE_GENERATION_ATTEMPTS = 5;

// Save a single shortUrl document in MongoDB
async function insertShortUrl(
  shortCode: string,
  longUrl: string,
  userId?: Types.ObjectId | null
): Promise<void> {
  const newUrl = new ShortUrl({
    full_url: longUrl,
    short_url: shortCode,
    ...(userId ? { user: userId } : {}),
  });
  await newUrl.save();
}

// Generate a unique random short code (retrying on rare collisions) or save a custom slug
export async function createShortUrl(
  url: string,
  userId?: Types.ObjectId | null,
  slug?: string
): Promise<string> {
  if (slug) {
    const existing = await ShortUrl.findOne({ short_url: slug }).select('_id').lean();
    if (existing) {
      throw new ConflictError('Custom slug already exists.');
    }

    try {
      await insertShortUrl(slug, url, userId);
      return slug;
    } catch (error: unknown) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError('Custom slug already exists.');
      }
      throw error;
    }
  }

  for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt++) {
    const shortCode = generateShortCode();
    try {
      await insertShortUrl(shortCode, url, userId);
      return shortCode;
    } catch (error: unknown) {
      if (isDuplicateKeyError(error)) {
        continue;
      }
      throw error;
    }
  }

  throw new AppError('Could not generate a unique short URL. Please try again.', 500);
}

// Look up the destination URL for a short code and atomically increment its click counter
export async function getDestinationUrl(shortCode: string): Promise<string> {
  const record = await ShortUrl.findOneAndUpdate(
    { short_url: shortCode },
    { $inc: { clicks: 1 } },
    { returnDocument: 'after', projection: { full_url: 1 } }
  ).lean<Pick<IShortUrl, 'full_url'>>();

  if (!record) {
    throw new NotFoundError('Short URL not found.');
  }

  // Defense-in-depth: ensure stored redirect targets always use http or https
  try {
    const parsed = new URL(record.full_url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new NotFoundError('Short URL not found.');
    }
  } catch {
    throw new NotFoundError('Short URL not found.');
  }

  return record.full_url;
}
