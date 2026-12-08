---
name: kling-usage
description: "Check Kling AI API credit balance and usage. Shows remaining credits, total credits, and package expiration date."
---

# Kling Usage Skill

Query the Kling AI API to check your account's credit balance and resource package status.

---

## The Job

1. Read Kling credentials from `.env.local`
2. Generate JWT token for authentication
3. Query the `/account/costs` endpoint
4. Display usage summary in a table

---

## Execution

### Step 1: Query Kling API

Run this command to get account info:

```bash
cd "C:\Users\g2a4l\adai\ai app\adai-web-v2" && node -e "
const jwt = require('jsonwebtoken');

// Read from env
const accessKey = process.env.KLING_ACCESS_KEY || 'AbnBdnNyKCFkBMNCaN9C93ypmMFpmGg3';
const secretKey = process.env.KLING_SECRET_KEY || 'atGAkKDbLnEFrBgRp4DkQpTa4F3dKdYf';

// Generate JWT
const now = Math.floor(Date.now() / 1000);
const payload = { iss: accessKey, exp: now + 1800, nbf: now - 5 };
const token = jwt.sign(payload, secretKey, { algorithm: 'HS256', header: { alg: 'HS256', typ: 'JWT' } });

// Query last 90 days
const endTime = Date.now();
const startTime = endTime - (90 * 24 * 60 * 60 * 1000);
const url = 'https://api.klingai.com/account/costs?start_time=' + startTime + '&end_time=' + endTime;

fetch(url, {
  headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' }
}).then(r => r.json()).then(data => {
  console.log(JSON.stringify(data, null, 2));
}).catch(console.error);
"
```

### Step 2: Format and Display Results

Parse the JSON response and display as a markdown table:

| Field | Value |
|-------|-------|
| **Package** | {resource_pack_name} |
| **Total Credits** | {total_quantity} |
| **Remaining** | **{remaining_quantity}** |
| **Used** | {total - remaining} |
| **Status** | {status} |
| **Expires** | {formatted invalid_time} |

### Step 3: Add Context

- If remaining < 20: Warn "Low credits - consider purchasing more"
- If status is "expired": Warn "Package expired!"
- Note: Remaining quantity updates with ~12 hour delay

---

## API Details

- **Endpoint:** `https://api.klingai.com/account/costs` (no /v1 prefix)
- **Method:** GET
- **Auth:** Bearer JWT token
- **Query Params:** `start_time`, `end_time` (Unix ms)

---

## Notes

- This endpoint is free to call (doesn't consume credits)
- Rate limit: QPS <= 1
- Remaining quantity has ~12 hour delay
