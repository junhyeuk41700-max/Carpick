'use strict';

window.CarPickMarketPrices = {
  async load(modelIds) {
    const response = await fetch('data/market-prices.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('시세 파일을 읽을 수 없습니다.');
    const { currency, prices } = await response.json();
    if (currency !== 'KRW_10000' || !Array.isArray(prices)) {
      throw new Error('시세 파일 형식이 올바르지 않습니다.');
    }

    const knownIds = new Set(modelIds);
    const result = new Map();
    for (const row of prices) {
      if (
        !row || !knownIds.has(row.modelId) || result.has(row.modelId) ||
        !Number.isFinite(row.min) || !Number.isFinite(row.max) ||
        row.min <= 0 || row.max < row.min ||
        typeof row.source !== 'string' || !row.source.trim() ||
        typeof row.asOf !== 'string' || !isValidDate(row.asOf)
      ) {
        throw new Error('시세 행에 잘못된 값이 있거나 차종 ID가 중복됩니다.');
      }
      result.set(row.modelId, {
        min: row.min,
        max: row.max,
        source: row.source.trim(),
        asOf: row.asOf,
      });
    }
    return result;
  },
};

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
