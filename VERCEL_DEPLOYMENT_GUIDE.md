# Vercel Deployment Guide for CarbonIQ

This guide explains how to properly deploy the CarbonIQ application to Vercel with all the necessary environment variables and configurations.

## Prerequisites

1. A Vercel account (https://vercel.com)
2. Vercel CLI installed (optional): `npm i -g vercel`
3. Pinata account for IPFS storage (https://pinata.cloud)

## Environment Variables Setup

### Required Environment Variables

Add these environment variables in your Vercel project settings (Settings → Environment Variables):

```bash
# Pinata/IPFS Configuration
PINATA_JWT=your_pinata_jwt_token
PINATA_API_KEY=your_pinata_api_key
PINATA_API_SECRET=your_pinata_api_secret

# Optional: Backup environment variables (if primary ones fail)
VITE_PINATA_JWT=your_pinata_jwt_token
VITE_PINATA_API_KEY=your_pinata_api_key
VITE_PINATA_API_SECRET=your_pinata_api_secret

# Other configurations
PING_MESSAGE=ping pong
VITE_PUBLIC_BUILDER_KEY=your_builder_key
```

### How to Get Pinata Credentials

1. Sign up at https://pinata.cloud
2. Go to API Keys section
3. Create a new API key with the following permissions:
   - `pinFileToIPFS`
   - `pinJSONToIPFS`
   - `pinList`
4. Copy the API Key, Secret Key, and JWT token

## Deployment Steps

### Option 1: Deploy via Vercel Dashboard

1. Go to https://vercel.com/dashboard
2. Click "Add New..." → "Project"
3. Import your Git repository
4. Configure the project:
   - **Framework Preset**: Vite
   - **Root Directory**: `./`
   - **Build Command**: `npm run build` or `pnpm build`
   - **Output Directory**: `dist/spa`
   - **Install Command**: `pnpm install`
5. Add all environment variables from the section above
6. Click "Deploy"

### Option 2: Deploy via Vercel CLI

1. Install Vercel CLI:
```bash
npm i -g vercel
```

2. In your project root directory, run:
```bash
vercel
```

3. Follow the prompts:
   - Link to existing project or create new
   - Select your scope
   - Confirm project settings

4. Set environment variables:
```bash
vercel env add PINATA_JWT production
vercel env add PINATA_API_KEY production
vercel env add PINATA_API_SECRET production
```

5. Deploy to production:
```bash
vercel --prod
```

## API Endpoints Configuration

The following API endpoints have been optimized for Vercel Edge Functions:

### Balance Management
- `/api/balance/store` - Store user balance in IPFS
- `/api/balance/email/[userEmail]` - Get balance by email
- `/api/balance/[userId]` - Get balance by user ID

### Admin
- `/api/admin/login` - Admin login
- `/api/admin/validate` - Validate admin session

### Marketplace
- `/api/marketplace/list` - Create listing
- `/api/marketplace/listings` - Get all listings
- `/api/marketplace/buy` - Buy listing

### Tickets
- `/api/tickets` - Manage tickets
- `/api/tickets/[id]` - Get/update specific ticket

## Key Changes Made for Vercel Deployment

### 1. Edge Runtime Configuration
All API endpoints now use Edge runtime for better performance:
```typescript
export const config = { runtime: 'edge' };
```

### 2. Global State Management
Since Edge functions are stateless, we use global variables for in-memory storage:
```typescript
declare global {
  var _carboniq_store: {
    emailToIpfsMap: Map<string, string>;
    userIdToEmail: Map<string, string>;
    inMemoryBalances: Map<string, any>;
  } | undefined;
}
```

### 3. Environment Variable Fallbacks
The code now checks multiple environment variable names:
```typescript
const jwt = process.env.PINATA_JWT || process.env.VITE_PINATA_JWT;
```

### 4. IPFS Gateway Redundancy
Multiple IPFS gateways are tried for better reliability:
- gateway.pinata.cloud
- ipfs.io
- cloudflare-ipfs.com
- gateway.ipfs.io

### 5. Enhanced Error Handling
- Timeouts for IPFS requests (10 seconds for search, 8 seconds per gateway)
- Proper error logging with context
- Fallback to in-memory storage when IPFS is unavailable

## Troubleshooting

### Issue: "Cannot fetch from IPFS"

**Solution:**
1. Verify Pinata credentials are correctly set in Vercel
2. Check Vercel function logs for specific error messages
3. Ensure Pinata account has sufficient storage/bandwidth

### Issue: "Admin dashboard not loading"

**Solution:**
1. Clear browser cache and cookies
2. Check that admin session is properly initialized
3. Verify Edge function logs in Vercel dashboard

### Issue: "Balance not updating"

**Solution:**
1. Check if IPFS pinning is successful in Pinata dashboard
2. Verify in-memory fallback is working
3. Look for timeout errors in function logs

## Testing the Deployment

After deployment, test these critical paths:

1. **Balance API**: 
   ```bash
   curl https://your-app.vercel.app/api/balance/email/test@example.com
   ```

2. **Admin Login**:
   ```bash
   curl -X POST https://your-app.vercel.app/api/admin/login \
     -H "Content-Type: application/json" \
     -d '{"username":"admin","password":"admin123"}'
   ```

3. **Marketplace Listings**:
   ```bash
   curl https://your-app.vercel.app/api/marketplace/listings
   ```

## Monitoring

1. **Vercel Dashboard**: Monitor function execution, errors, and logs
2. **Pinata Dashboard**: Track IPFS storage usage and API calls
3. **Browser Console**: Check for client-side errors

## Performance Optimization Tips

1. **Use Edge Functions**: Already configured for all API routes
2. **Enable Caching**: For static assets and appropriate API responses
3. **Optimize Images**: Use Next.js Image component or Vercel's image optimization
4. **Monitor Cold Starts**: Edge functions have minimal cold start times

## Security Considerations

1. **Never commit sensitive credentials** to Git
2. **Use Vercel's environment variable encryption**
3. **Implement rate limiting** for production
4. **Add authentication** to sensitive endpoints
5. **Use HTTPS only** (automatic with Vercel)

## Support

For issues specific to:
- **Vercel deployment**: Check Vercel documentation or support
- **Pinata/IPFS**: Refer to Pinata documentation
- **Application bugs**: Check the application logs in Vercel dashboard

## Next Steps

1. Set up a custom domain in Vercel settings
2. Configure production environment variables
3. Enable Vercel Analytics for monitoring
4. Set up error tracking (e.g., Sentry)
5. Configure automated deployments from Git
