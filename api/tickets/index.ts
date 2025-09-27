import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { Ticket, CreateTicketRequest, TicketsListResponse } from '../../shared/api';
import crypto from 'crypto';
import { sessions } from '../admin/login';

// In-memory ticket store (use database in production)
let tickets: Ticket[] = [];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    return handleListTickets(req, res);
  } else if (req.method === 'POST') {
    return handleCreateTicket(req, res);
  } else {
    return res.status(405).json({ error: 'Method not allowed' });
  }
}

async function handleListTickets(req: VercelRequest, res: VercelResponse) {
  try {
    const walletAddress = req.query.walletAddress as string;
    const adminToken = req.headers['x-admin-token'] as string;

    let filtered = tickets;

    // Admin can see all tickets
    if (adminToken) {
      const session = sessions.get(adminToken);
      if (!session || Date.now() > session.expiresAt) {
        return res.status(401).json({ error: "Invalid or expired admin token" });
      }
    } else if (walletAddress) {
      // Non-admin users can only see their own tickets
      filtered = tickets.filter(t => t.walletAddress === walletAddress);
    } else {
      return res.status(400).json({ error: "Wallet address required for non-admin users" });
    }

    const response: TicketsListResponse = { tickets: filtered };
    return res.status(200).json(response);
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "Failed to list tickets" });
  }
}

async function handleCreateTicket(req: VercelRequest, res: VercelResponse) {
  try {
    const { walletAddress, reportCid, reportName, analysis, userId, userEmail } = req.body as CreateTicketRequest;
    if (!walletAddress || !reportCid || !reportName || !analysis || !userId || !userEmail) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const now = new Date().toISOString();
    const ticket: Ticket = {
      id: crypto.randomUUID(),
      walletAddress,
      userId,
      userEmail,
      reportCid,
      reportName,
      analysis,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };

    tickets.unshift(ticket);
    return res.status(201).json(ticket);
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "Failed to create ticket" });
  }
}

// Export tickets for other endpoints
export { tickets };
