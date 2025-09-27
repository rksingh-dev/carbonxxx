import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sessions } from './login';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const token = req.headers['x-admin-token'] as string;
    if (!token) {
      return res.status(401).json({ error: "Admin token required" });
    }

    const session = sessions.get(token);
    if (!session || Date.now() > session.expiresAt) {
      sessions.delete(token);
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    return res.status(200).json({ valid: true });
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "Validation failed" });
  }
}
