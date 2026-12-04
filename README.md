# open-meteo-air-quality-aqi-mcp

Real-time US and European Air Quality Index (AQI), PM2.5, PM10, nitrogen dioxide, ozone, pollen, and UV index forecasts over Model Context Protocol (MCP). Climate risk platforms, outdoor logistics teams, health apps, and ESG analysts can query live global air quality from Open-Meteo with zero API keys and zero sign-up. It connects right away.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free hosted Cloudflare Worker endpoint.

```text
https://open-meteo-air-quality-aqi-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `get_current_air_quality` | Fetch live US AQI, European AQI, EPA category, PM2.5, PM10, NO2, SO2, CO, ozone, and UV index |
| `get_aqi_hourly_forecast` | Retrieve 1 to 5 days of hourly US and European AQI, PM2.5, PM10, and ozone forecasts |
| `get_pollen_allergy_forecast` | Check hourly peak alder, birch, grass, mugwort, olive, and ragweed pollen counts and allergy risk |
| `get_uv_exposure_forecast` | Forecast peak UV index and clear-sky UV exposure with sun-safety risk ratings |
| `assess_outdoor_air_safety` | Evaluate 24-hour outdoor operational air quality and UV safety risk for field crews and events |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "open-meteo-air-quality-aqi": {
      "url": "https://open-meteo-air-quality-aqi-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run the server locally on Node 20 or newer over stdio.

```bash
npm install
npm start
```

## Compliance and reliability

Every upstream request queries `air-quality-api.open-meteo.com/v1/air-quality` with a polite `User-Agent` header (`mcpstamp-openmeteo-aqi/1.0 (hello@mcpstamp.com)`) and automatic retry on transient 5xx or network errors. Cloudflare edge caching applies only to HTTP 2xx responses, so upstream faults don't linger in cache. All five tools declare read-only, non-destructive, idempotent, open-world annotations, and the Worker negotiates newer protocol versions down to the SDK version cleanly.

## More MCP servers and readiness check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and client setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.open-meteo-air-quality-aqi-mcp) with hosted commercial servers and priority endpoints.
