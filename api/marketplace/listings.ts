import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { ListListingsResponse } from '../../shared/api';
import { listings } from './list';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const status = (req.query.status as string) || "active";
    const filtered = listings.filter((l) => (status ? l.status === status : true));
    const resp: ListListingsResponse = { listings: filtered };
    return res.status(200).json(resp);
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "Failed to list" });
  }
}
