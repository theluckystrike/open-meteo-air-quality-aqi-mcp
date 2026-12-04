// Tool registry shared by stdio and Cloudflare Worker entries.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  InputError,
  REPO,
  getCurrentAirQuality,
  getAqiHourlyForecast,
  getPollenAllergyForecast,
  getUvExposureForecast,
  assessOutdoorAirSafety,
} from './core.js';

export const VERSION = '1.0.1';

export const META = {
  alias: 'open-meteo-air-quality-aqi',
  metaDescription:
    'Real-time US and European AQI, PM2.5, PM10, NO2, ozone, pollen, and UV index forecasts from Open-Meteo over MCP.',
  intro:
    'Real-time US and European AQI, PM2.5, PM10, NO2, ozone, pollen, and UV index forecasts powered by Open-Meteo Air Quality.',
};

export const TOOL_INFO = [
  {
    name: 'get_current_air_quality',
    blurb: 'Get real-time US AQI, European AQI, PM2.5, PM10, NO2, SO2, CO, ozone, and UV index for any coordinates.',
  },
  {
    name: 'get_aqi_hourly_forecast',
    blurb: 'Retrieve multi-day hourly US and European AQI, PM2.5, PM10, and ozone forecasts with peak AQI timing.',
  },
  {
    name: 'get_pollen_allergy_forecast',
    blurb: 'Inspect hourly peak alder, birch, grass, mugwort, olive, and ragweed pollen counts and allergy risk.',
  },
  {
    name: 'get_uv_exposure_forecast',
    blurb: 'Get hourly UV index and clear-sky UV forecasts with peak exposure window and sun-safety risk tier.',
  },
  {
    name: 'assess_outdoor_air_safety',
    blurb: 'Evaluate 24-hour outdoor operational air quality and UV safety risk for field crews, events, and logistics.',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };

function ok(data) {
  return {
    content: [{ type: 'text', text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text', text: `${e instanceof InputError ? 'Error' : 'Upstream Open-Meteo Air Quality API error'}: ${msg}` }],
  };
}

const wrap = (fn) => async (a) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText) {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'get_current_air_quality',
    {
      title: 'Get current air quality',
      description:
        'Retrieve live US AQI, European AQI, EPA health category, PM2.5, PM10, NO2, SO2, CO, ozone, and UV index for a latitude and longitude.',
      inputSchema: {
        latitude: z.number().min(-90).max(90).describe('WGS84 latitude in decimal degrees (e.g. 37.7749).'),
        longitude: z.number().min(-180).max(180).describe('WGS84 longitude in decimal degrees (e.g. -122.4194).'),
      },
      annotations: { title: 'Get current air quality', ...RO },
    },
    wrap((a) => getCurrentAirQuality(fetchText, a))
  );

  server.registerTool(
    'get_aqi_hourly_forecast',
    {
      title: 'Get hourly AQI forecast',
      description:
        'Retrieve 1 to 5 days of hourly US/EU AQI, PM2.5, PM10, and ozone forecasts with peak AQI timestamp.',
      inputSchema: {
        latitude: z.number().min(-90).max(90).describe('WGS84 latitude.'),
        longitude: z.number().min(-180).max(180).describe('WGS84 longitude.'),
        forecast_days: z.number().int().min(1).max(5).optional().describe('Forecast horizon in days (1 to 5, default 2).'),
      },
      annotations: { title: 'Get hourly AQI forecast', ...RO },
    },
    wrap((a) => getAqiHourlyForecast(fetchText, a))
  );

  server.registerTool(
    'get_pollen_allergy_forecast',
    {
      title: 'Get pollen allergy forecast',
      description:
        'Fetch peak alder, birch, grass, mugwort, olive, and ragweed pollen grains/m3 and allergy risk tier.',
      inputSchema: {
        latitude: z.number().min(-90).max(90).describe('WGS84 latitude.'),
        longitude: z.number().min(-180).max(180).describe('WGS84 longitude.'),
        forecast_days: z.number().int().min(1).max(5).optional().describe('Forecast horizon in days (1 to 5, default 2).'),
      },
      annotations: { title: 'Get pollen allergy forecast', ...RO },
    },
    wrap((a) => getPollenAllergyForecast(fetchText, a))
  );

  server.registerTool(
    'get_uv_exposure_forecast',
    {
      title: 'Get UV exposure forecast',
      description:
        'Forecast peak UV index and clear-sky UV index over 1 to 5 days with sun-safety risk rating.',
      inputSchema: {
        latitude: z.number().min(-90).max(90).describe('WGS84 latitude.'),
        longitude: z.number().min(-180).max(180).describe('WGS84 longitude.'),
        forecast_days: z.number().int().min(1).max(5).optional().describe('Forecast horizon in days (1 to 5, default 2).'),
      },
      annotations: { title: 'Get UV exposure forecast', ...RO },
    },
    wrap((a) => getUvExposureForecast(fetchText, a))
  );

  server.registerTool(
    'assess_outdoor_air_safety',
    {
      title: 'Assess outdoor air safety',
      description:
        'Combine current and 24-hour peak US AQI, PM2.5, ozone, and UV index into an operational outdoor safety rating.',
      inputSchema: {
        latitude: z.number().min(-90).max(90).describe('WGS84 latitude.'),
        longitude: z.number().min(-180).max(180).describe('WGS84 longitude.'),
      },
      annotations: { title: 'Assess outdoor air safety', ...RO },
    },
    wrap((a) => assessOutdoorAirSafety(fetchText, a))
  );

  return server;
}
