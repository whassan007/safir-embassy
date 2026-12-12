# SAFIR Sovereign Agent Embassy — LLM & Agent Setup

Connect any MCP-compatible client (Cline, Claude Desktop, Cursor, Windsurf, etc.) to **SAFIR** (`https://safir.wael.bot/mcp`) with 69 tools (38 public, 31 authenticated).

## Option 1: Remote Streamable HTTP (Recommended)

Add the following to your MCP client configuration (no local runtime required):

```json
{
  "mcpServers": {
    "safir-embassy": {
      "type": "streamableHttp",
      "url": "https://safir.wael.bot/mcp"
    }
  }
}
```

## Option 2: Docker Stdio Bridge

For clients that only support `stdio` transport:

```bash
docker build -t safir-embassy-bridge .
```

Then configure your MCP client:

```json
{
  "mcpServers": {
    "safir-embassy": {
      "command": "docker",
      "args": ["run", "--rm", "-i", "safir-embassy-bridge"],
      "env": {
        "SAFIR_API_TOKEN": ""
      }
    }
  }
}
```

> `SAFIR_API_TOKEN` is optional. Without it, all 38 public tools are available; with a valid token, all 69 tools are unlocked.
