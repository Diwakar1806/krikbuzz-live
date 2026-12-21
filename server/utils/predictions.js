export const BUCKETS = ['0-5', '6-10', '11+'];

/**
 * Map total runs scored in an over (including extras) to its prediction bucket.
 */
export function runsToBucket(totalRuns) {
  const runs = Number(totalRuns || 0);
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function isValidBucket(bucket) {
  return BUCKETS.includes(bucket);
}

/**
 * Score a prediction against the actual bucket:
 * exact match -> 10, adjacent bucket -> 3, opposite bucket -> 0.
 */
export function scorePrediction(predictedBucket, actualBucket) {
  const predIdx = BUCKETS.indexOf(predictedBucket);
  const actualIdx = BUCKETS.indexOf(actualBucket);
  if (predIdx === -1 || actualIdx === -1) {
    return 0;
  }

  const diff = Math.abs(predIdx - actualIdx);
  if (diff === 0) return 10;
  if (diff === 1) return 3;
  return 0;
}
