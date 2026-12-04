import test from 'node:test';
import assert from 'node:assert/strict';
import {
  InputError,
  getCurrentAirQuality,
  getAqiHourlyForecast,
  getPollenAllergyForecast,
  getUvExposureForecast,
  assessOutdoorAirSafety,
} from '../src/core.js';
import worker from '../src/worker.js';

const mockFetch = async () =>
  JSON.stringify({
    latitude: 37.8,
    longitude: -122.4,
    timezone: 'America/Los_Angeles',
    current: {
      time: '2026-12-04T10:00',
      us_aqi: 42,
      european_aqi: 28,
      pm2_5: 8.4,
      pm10: 14.2,
      nitrogen_dioxide: 12.1,
      sulphur_dioxide: 1.3,
      carbon_monoxide: 210,
      ozone: 48.0,
      uv_index: 3.5,
    },
    hourly: {
      time: ['2026-12-04T10:00', '2026-12-04T11:00', '2026-12-04T12:00'],
      us_aqi: [42, 55, 61],
      european_aqi: [28, 34, 38],
      pm2_5: [8.4, 11.2, 13.0],
      pm10: [14.2, 16.5, 18.0],
      ozone: [48.0, 52.0, 58.0],
      alder_pollen: [0, 2, 1],
      birch_pollen: [0, 0, 0],
      grass_pollen: [12, 24, 18],
      mugwort_pollen: [0, 0, 0],
      olive_pollen: [0, 0, 0],
      ragweed_pollen: [0, 0, 0],
      uv_index: [3.5, 5.2, 6.4],
      uv_index_clear_sky: [4.0, 6.0, 7.1],
    },
  });

test('getCurrentAirQuality returns EPA category and pollutants', async () => {
  const res = await getCurrentAirQuality(mockFetch, { latitude: 37.7749, longitude: -122.4194 });
  assert.equal(res.epa_category, 'Good');
  assert.equal(res.readings.us_aqi, 42);
  assert.equal(res.readings.pm2_5_ug_m3, 8.4);
});

test('getCurrentAirQuality rejects out-of-range latitude', async () => {
  await assert.rejects(() => getCurrentAirQuality(mockFetch, { latitude: 120, longitude: 0 }), InputError);
});

test('getAqiHourlyForecast finds peak AQI window', async () => {
  const res = await getAqiHourlyForecast(mockFetch, { latitude: 37.77, longitude: -122.42, forecast_days: 2 });
  assert.equal(res.peak_us_aqi, 61);
  assert.equal(res.peak_epa_category, 'Moderate');
});

test('getPollenAllergyForecast computes peak pollen and risk', async () => {
  const res = await getPollenAllergyForecast(mockFetch, { latitude: 48.85, longitude: 2.35 });
  assert.equal(res.allergy_risk, 'MODERATE');
  assert.equal(res.peak_grains_per_m3.grass_pollen, 24);
});

test('getUvExposureForecast classifies UV risk tier', async () => {
  const res = await getUvExposureForecast(mockFetch, { latitude: 37.77, longitude: -122.42 });
  assert.equal(res.peak_uv_index, 6.4);
  assert.equal(res.uv_risk_tier, 'HIGH');
});

test('assessOutdoorAirSafety returns operational risk tier', async () => {
  const res = await assessOutdoorAirSafety(mockFetch, { latitude: 37.77, longitude: -122.42 });
  assert.equal(res.operational_risk, 'MODERATE');
  assert.equal(res.peak_24h_us_aqi, 61);
});

test('worker responds on /health and /mcp tools/list', async () => {
  const health = await worker.fetch(new Request('https://example.workers.dev/health'));
  assert.equal(health.status, 200);
  const req = new Request('https://example.workers.dev/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
  });
  const res = await worker.fetch(req);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.result.tools.length, 5);
  for (const t of body.result.tools) {
    assert.equal(t.annotations.readOnlyHint, true);
    assert.equal(t.annotations.destructiveHint, false);
  }
});
