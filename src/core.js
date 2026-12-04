// Core Open-Meteo Air Quality API domain functions.
export const REPO = 'open-meteo-air-quality-aqi-mcp';
export const BASE_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=gh.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

export class InputError extends Error {
  constructor(msg) {
    super(msg);
    this.name = 'InputError';
  }
}

function validateCoords(lat, lon) {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new InputError('latitude must be between -90 and 90');
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    throw new InputError('longitude must be between -180 and 180');
  }
}

function usAqiCategory(aqi) {
  if (aqi == null) return 'UNKNOWN';
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Moderate';
  if (aqi <= 150) return 'Unhealthy for Sensitive Groups';
  if (aqi <= 200) return 'Unhealthy';
  if (aqi <= 300) return 'Very Unhealthy';
  return 'Hazardous';
}

function maxValid(arr) {
  const nums = (arr || []).filter((v) => typeof v === 'number' && Number.isFinite(v));
  return nums.length ? Math.max(...nums) : null;
}

export async function getCurrentAirQuality(fetchText, args) {
  validateCoords(args.latitude, args.longitude);
  const qs = new URLSearchParams({
    latitude: String(args.latitude),
    longitude: String(args.longitude),
    current: 'us_aqi,european_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,uv_index',
    timezone: 'auto',
  });
  const url = `${BASE_URL}?${qs.toString()}`;
  const data = JSON.parse(await fetchText(url, { cacheTtl: 300 }));
  const c = data.current || {};
  const category = usAqiCategory(c.us_aqi);
  return {
    summary: `Current air quality at (${data.latitude}, ${data.longitude}): US AQI ${c.us_aqi ?? 'n/a'} (${category}), EU AQI ${c.european_aqi ?? 'n/a'}, PM2.5 ${c.pm2_5 ?? 'n/a'} ug/m3, ozone ${c.ozone ?? 'n/a'} ug/m3.`,
    source: url,
    latitude: data.latitude,
    longitude: data.longitude,
    timezone: data.timezone,
    observed_at: c.time,
    epa_category: category,
    readings: {
      us_aqi: c.us_aqi ?? null,
      european_aqi: c.european_aqi ?? null,
      pm2_5_ug_m3: c.pm2_5 ?? null,
      pm10_ug_m3: c.pm10 ?? null,
      nitrogen_dioxide_ug_m3: c.nitrogen_dioxide ?? null,
      sulphur_dioxide_ug_m3: c.sulphur_dioxide ?? null,
      carbon_monoxide_ug_m3: c.carbon_monoxide ?? null,
      ozone_ug_m3: c.ozone ?? null,
      uv_index: c.uv_index ?? null,
    },
  };
}

export async function getAqiHourlyForecast(fetchText, args) {
  validateCoords(args.latitude, args.longitude);
  const days = Math.min(Math.max(Number(args.forecast_days ?? 2), 1), 5);
  const qs = new URLSearchParams({
    latitude: String(args.latitude),
    longitude: String(args.longitude),
    hourly: 'us_aqi,european_aqi,pm2_5,pm10,ozone',
    forecast_days: String(days),
    timezone: 'auto',
  });
  const url = `${BASE_URL}?${qs.toString()}`;
  const data = JSON.parse(await fetchText(url, { cacheTtl: 600 }));
  const h = data.hourly || {};
  const times = h.time || [];
  const peakAqi = maxValid(h.us_aqi);
  const peakIdx = peakAqi != null ? (h.us_aqi || []).indexOf(peakAqi) : -1;
  const sample = times.slice(0, 24).map((t, i) => ({
    time: t,
    us_aqi: h.us_aqi?.[i] ?? null,
    european_aqi: h.european_aqi?.[i] ?? null,
    pm2_5: h.pm2_5?.[i] ?? null,
    pm10: h.pm10?.[i] ?? null,
    ozone: h.ozone?.[i] ?? null,
  }));
  return {
    summary: `${days}-day AQI forecast for (${data.latitude}, ${data.longitude}): peak US AQI ${peakAqi ?? 'n/a'} (${usAqiCategory(peakAqi)})${peakIdx >= 0 ? ` at ${times[peakIdx]}` : ''}.`,
    source: url,
    latitude: data.latitude,
    longitude: data.longitude,
    forecast_days: days,
    peak_us_aqi: peakAqi,
    peak_us_aqi_time: peakIdx >= 0 ? times[peakIdx] : null,
    peak_epa_category: usAqiCategory(peakAqi),
    peak_pm2_5_ug_m3: maxValid(h.pm2_5),
    next_24h_hourly: sample,
  };
}

export async function getPollenAllergyForecast(fetchText, args) {
  validateCoords(args.latitude, args.longitude);
  const days = Math.min(Math.max(Number(args.forecast_days ?? 2), 1), 5);
  const qs = new URLSearchParams({
    latitude: String(args.latitude),
    longitude: String(args.longitude),
    hourly: 'alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,olive_pollen,ragweed_pollen',
    forecast_days: String(days),
    timezone: 'auto',
  });
  const url = `${BASE_URL}?${qs.toString()}`;
  const data = JSON.parse(await fetchText(url, { cacheTtl: 900 }));
  const h = data.hourly || {};
  const peaks = {
    alder_pollen: maxValid(h.alder_pollen),
    birch_pollen: maxValid(h.birch_pollen),
    grass_pollen: maxValid(h.grass_pollen),
    mugwort_pollen: maxValid(h.mugwort_pollen),
    olive_pollen: maxValid(h.olive_pollen),
    ragweed_pollen: maxValid(h.ragweed_pollen),
  };
  const vals = Object.values(peaks).filter((v) => v != null);
  const highest = vals.length ? Math.max(...vals) : null;
  const risk = highest == null ? 'UNAVAILABLE' : highest >= 100 ? 'HIGH' : highest >= 20 ? 'MODERATE' : 'LOW';
  return {
    summary: `Pollen allergy risk at (${data.latitude}, ${data.longitude}) over ${days}d is ${risk}${highest != null ? ` (peak ${highest} grains/m3)` : ' (pollen sensors cover Europe primarily)'}.`,
    source: url,
    latitude: data.latitude,
    longitude: data.longitude,
    forecast_days: days,
    allergy_risk: risk,
    peak_grains_per_m3: peaks,
  };
}

export async function getUvExposureForecast(fetchText, args) {
  validateCoords(args.latitude, args.longitude);
  const days = Math.min(Math.max(Number(args.forecast_days ?? 2), 1), 5);
  const qs = new URLSearchParams({
    latitude: String(args.latitude),
    longitude: String(args.longitude),
    hourly: 'uv_index,uv_index_clear_sky',
    forecast_days: String(days),
    timezone: 'auto',
  });
  const url = `${BASE_URL}?${qs.toString()}`;
  const data = JSON.parse(await fetchText(url, { cacheTtl: 600 }));
  const h = data.hourly || {};
  const times = h.time || [];
  const peakUv = maxValid(h.uv_index);
  const peakIdx = peakUv != null ? (h.uv_index || []).indexOf(peakUv) : -1;
  const tier = peakUv == null ? 'UNKNOWN' : peakUv >= 11 ? 'EXTREME' : peakUv >= 8 ? 'VERY_HIGH' : peakUv >= 6 ? 'HIGH' : peakUv >= 3 ? 'MODERATE' : 'LOW';
  return {
    summary: `Peak UV exposure over ${days}d at (${data.latitude}, ${data.longitude}) is ${peakUv ?? 'n/a'} (${tier})${peakIdx >= 0 ? ` at ${times[peakIdx]}` : ''}.`,
    source: url,
    latitude: data.latitude,
    longitude: data.longitude,
    forecast_days: days,
    uv_risk_tier: tier,
    peak_uv_index: peakUv,
    peak_uv_time: peakIdx >= 0 ? times[peakIdx] : null,
    peak_clear_sky_uv: maxValid(h.uv_index_clear_sky),
  };
}

export async function assessOutdoorAirSafety(fetchText, args) {
  validateCoords(args.latitude, args.longitude);
  const qs = new URLSearchParams({
    latitude: String(args.latitude),
    longitude: String(args.longitude),
    current: 'us_aqi,pm2_5,ozone,uv_index',
    hourly: 'us_aqi,pm2_5,uv_index',
    forecast_days: '1',
    timezone: 'auto',
  });
  const url = `${BASE_URL}?${qs.toString()}`;
  const data = JSON.parse(await fetchText(url, { cacheTtl: 300 }));
  const c = data.current || {};
  const h = data.hourly || {};
  const peakAqi24h = maxValid(h.us_aqi) ?? c.us_aqi ?? 0;
  const peakUv24h = maxValid(h.uv_index) ?? c.uv_index ?? 0;
  const risk = peakAqi24h > 150 ? 'VERY_HIGH' : peakAqi24h > 100 || peakUv24h >= 8 ? 'HIGH' : peakAqi24h > 50 || peakUv24h >= 6 ? 'MODERATE' : 'LOW';
  const guidance =
    risk === 'LOW'
      ? 'Normal outdoor operations and logistics are safe.'
      : risk === 'MODERATE'
        ? 'Safe for most crews; sensitive workers should monitor air quality and UV protection.'
        : 'Limit strenuous outdoor exposure, rotate crews, and provide respiratory or UV protection.';
  return {
    summary: `Outdoor air safety risk at (${data.latitude}, ${data.longitude}) is ${risk}: current US AQI ${c.us_aqi ?? 'n/a'}, 24h peak US AQI ${peakAqi24h}, 24h peak UV ${peakUv24h}.`,
    source: url,
    latitude: data.latitude,
    longitude: data.longitude,
    operational_risk: risk,
    guidance,
    current_us_aqi: c.us_aqi ?? null,
    current_pm2_5_ug_m3: c.pm2_5 ?? null,
    peak_24h_us_aqi: peakAqi24h,
    peak_24h_uv_index: peakUv24h,
  };
}
