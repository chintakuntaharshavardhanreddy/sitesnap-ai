import path from 'node:path';

export const PORT = Number(process.env.PORT || 5000);
export const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
export const STORAGE_PATH = path.resolve(process.env.STORAGE_PATH || './storage/jobs');
export const MAX_PAGES = Math.min(Math.max(Number(process.env.MAX_PAGES || 30), 1), 100);
export const MAX_CONCURRENT_JOBS = Math.max(Number(process.env.MAX_CONCURRENT_JOBS || 1), 1);
export const NAVIGATION_TIMEOUT_MS = Math.max(Number(process.env.NAVIGATION_TIMEOUT_MS || 30000), 5000);
export const MAX_SITEMAP_BYTES = Number(process.env.MAX_SITEMAP_BYTES || 2_000_000);
