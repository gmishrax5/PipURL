import type { Request, Response } from 'express';
import {
  getVisitorCount as getVisitorCountService,
  hashVisitorIdentity,
  recordUniqueVisitor,
} from '../service/visitor.service.js';

function extractClientIp(req: Request): string {
  const forwardedFor = req.headers['x-forwarded-for'];
  if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  } else if (Array.isArray(forwardedFor) && forwardedFor.length > 0) {
    const firstIp = forwardedFor[0]?.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }

  return req.ip || '127.0.0.1';
}

// GET /api/visitor: return current unique visitor count with no-store cache headers
export async function getVisitorCount(_req: Request, res: Response): Promise<void> {
  const count = await getVisitorCountService();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ count });
}

// POST /api/visitor: deduplicate visitor using SHA-256(ip:userAgent) and return updated total
export async function trackUniqueVisitor(req: Request, res: Response): Promise<void> {
  const ip = extractClientIp(req);
  const userAgent = req.get('user-agent') || 'unknown';
  const visitorHash = hashVisitorIdentity(ip, userAgent);

  const count = await recordUniqueVisitor(visitorHash);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ count });
}
