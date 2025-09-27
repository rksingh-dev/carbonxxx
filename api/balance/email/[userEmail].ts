import type { VercelRequest, VercelResponse } from '@vercel/node';
import { emailToIpfsMap, inMemoryBalances, UserBalance, getPinataAuthHeaders } from '../store';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userEmail } = req.query;
    if (!userEmail || typeof userEmail !== 'string') {
      return res.status(400).json({ error: "User email required" });
    }

    const emailKey = userEmail.toLowerCase();

    // Check in-memory first
    const mem = inMemoryBalances.get(emailKey);
    if (mem) {
      return res.status(200).json(mem);
    }

    // Try to fetch from IPFS using the stored hash
    let ipfsHash = emailToIpfsMap.get(emailKey);

    if (!ipfsHash) {
      const headers = getPinataAuthHeaders();
      if (headers) {
        try {
          const searchUrl = `https://api.pinata.cloud/data/pinList?status=pinned&metadata[name]=${encodeURIComponent(emailKey + "_balance.json")}`;
          const searchRes = await fetch(searchUrl, { headers: { ...headers } });
          if (searchRes.ok) {
            const json = await searchRes.json();
            const rows = json?.rows || json?.items || [];
            if (Array.isArray(rows) && rows.length > 0) {
              const first = rows[0];
              const hash = first?.ipfs_pin_hash || first?.ipfsHash || first?.cid;
              if (hash) {
                ipfsHash = hash;
                emailToIpfsMap.set(emailKey, ipfsHash);
              }
            }
          }
        } catch (e) {
          console.warn('Pinata search error:', e);
        }
      }

      if (!ipfsHash) {
        return res.status(200).json({
          userEmail: emailKey,
          totalBalance: 0,
          rupeesBalance: 100,
          transactions: [],
          lastUpdated: new Date().toISOString(),
        });
      }
    }

    const ipfsUrl = `https://gateway.pinata.cloud/ipfs/${ipfsHash}`;
    try {
      const response = await fetch(ipfsUrl);
      if (!response.ok) {
        return res.status(200).json({
          userEmail: emailKey,
          totalBalance: 0,
          rupeesBalance: 100,
          transactions: [],
          lastUpdated: new Date().toISOString(),
        });
      }
      const balance: UserBalance = await response.json();
      // Ensure rupeesBalance default
      if (typeof balance.rupeesBalance !== 'number') {
        balance.rupeesBalance = 100;
      }
      return res.status(200).json(balance);
    } catch (e) {
      return res.status(200).json({
        userEmail: emailKey,
        totalBalance: 0,
        rupeesBalance: 100,
        transactions: [],
        lastUpdated: new Date().toISOString(),
      });
    }
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "Failed to retrieve balance" });
  }
}
