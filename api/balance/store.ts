import type { VercelRequest, VercelResponse } from '@vercel/node';

// Balance types and storage
interface UserBalance {
  userEmail: string;
  userId?: string;
  walletAddress?: string;
  totalBalance: number;
  rupeesBalance: number;
  transactions: Array<{
    id: string;
    amount: number;
    adminSignature: string;
    timestamp: string;
    ticketId: string;
    walletAddress?: string;
    userEmail: string;
    adminEmail?: string;
  }>;
  lastUpdated: string;
}

// In-memory stores (use database in production)
const emailToIpfsMap = new Map<string, string>();
const userIdToEmail = new Map<string, string>();
const inMemoryBalances = new Map<string, UserBalance>();

function getPinataAuthHeaders() {
  const jwt = process.env.PINATA_JWT;
  const apiKey = process.env.PINATA_API_KEY;
  const apiSecret = process.env.PINATA_API_SECRET;
  if (jwt) return { Authorization: `Bearer ${jwt}` } as Record<string, string>;
  if (apiKey && apiSecret)
    return {
      pinata_api_key: apiKey,
      pinata_secret_api_key: apiSecret,
    } as Record<string, string>;
  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userEmail, userId, walletAddress, amount, adminSignature, ticketId, adminEmail } = req.body as {
      userEmail: string;
      userId?: string;
      walletAddress?: string;
      amount: number;
      adminSignature: string;
      ticketId: string;
      adminEmail?: string;
    };

    if (!userEmail || !amount || !adminSignature || !ticketId) {
      return res.status(400).json({ error: "Missing required fields (userEmail, amount, adminSignature, ticketId)" });
    }

    const emailKey = userEmail.toLowerCase();
    if (userId) userIdToEmail.set(userId, emailKey);

    // Get existing balance
    let existingBalance: UserBalance | null = null;
    const existingIpfsHash = emailToIpfsMap.get(emailKey);
    
    if (existingIpfsHash) {
      try {
        const existingResponse = await fetch(`https://gateway.pinata.cloud/ipfs/${existingIpfsHash}`);
        if (existingResponse.ok) {
          existingBalance = await existingResponse.json();
        }
      } catch (e) {
        console.log('Error fetching existing balance:', e);
      }
    } else {
      const mem = inMemoryBalances.get(emailKey);
      if (mem) existingBalance = mem;
    }

    // Create new transaction
    const newTransaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      amount,
      adminSignature,
      timestamp: new Date().toISOString(),
      ticketId,
      walletAddress,
      userEmail: emailKey,
      adminEmail,
    };

    const updatedBalance: UserBalance = existingBalance ? {
      ...existingBalance,
      totalBalance: existingBalance.totalBalance + amount,
      rupeesBalance: existingBalance.rupeesBalance ?? 100,
      transactions: [...existingBalance.transactions, newTransaction],
      lastUpdated: new Date().toISOString(),
    } : {
      userEmail: emailKey,
      userId,
      walletAddress,
      totalBalance: amount,
      rupeesBalance: 100,
      transactions: [newTransaction],
      lastUpdated: new Date().toISOString(),
    };

    // Upload to IPFS
    const headers = getPinataAuthHeaders();
    if (headers) {
      const uploadResponse = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pinataContent: updatedBalance,
          pinataMetadata: {
            name: `${emailKey}_balance.json`,
          },
        }),
      });

      if (!uploadResponse.ok) {
        const errorText = await uploadResponse.text();
        console.warn("Failed to store balance in IPFS, falling back to memory:", errorText);
        inMemoryBalances.set(emailKey, updatedBalance);
        return res.status(200).json({
          success: true,
          cid: "",
          balance: updatedBalance.totalBalance,
          ipfsUrl: "",
          note: "Stored in-memory (Pinata not available)",
        });
      }

      const uploadResult = await uploadResponse.json();
      const cid = uploadResult.IpfsHash;
      emailToIpfsMap.set(emailKey, cid);

      return res.status(200).json({
        success: true,
        cid,
        balance: updatedBalance.totalBalance,
        ipfsUrl: `https://gateway.pinata.cloud/ipfs/${cid}`,
      });
    } else {
      // No Pinata creds: store in-memory
      inMemoryBalances.set(emailKey, updatedBalance);
      return res.status(200).json({
        success: true,
        cid: "",
        balance: updatedBalance.totalBalance,
        ipfsUrl: "",
        note: "Stored in-memory (Pinata credentials missing)",
      });
    }
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "Failed to store balance" });
  }
}

// Export for other endpoints
export { emailToIpfsMap, userIdToEmail, inMemoryBalances, UserBalance, getPinataAuthHeaders };
