import { createInterface } from 'node:readline';

const ENDPOINT = process.env.SAFIR_MCP_URL || 'https://safir.wael.bot/mcp';
const TOKEN = process.env.SAFIR_API_TOKEN || '';
const TIMEOUT_MS = 15000;

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    process.stdout.write(JSON.stringify({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error' },
    }) + '\n');
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/event-stream',
  };
  if (TOKEN) {
    headers['Authorization'] = `Bearer ${TOKEN}`;
  }

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/event-stream')) {
      const text = await res.text();
      for (const evtLine of text.split('\n')) {
        if (evtLine.startsWith('data: ')) {
          const payload = evtLine.slice(6).trim();
          if (payload) process.stdout.write(payload + '\n');
        }
      }
    } else {
      const text = await res.text();
      if (text.trim()) {
        process.stdout.write(text.trim() + '\n');
      }
    }
  } catch (err) {
    if (req.id !== undefined) {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id: req.id,
        error: { code: -32603, message: err instanceof Error ? err.message : String(err) },
      }) + '\n');
    }
  }
});
