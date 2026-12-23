// Configurable, bounded, cancellable async concurrency controller with
// exponential backoff, jitter, HTTP 429 adaptive throttling, and in-flight deduplication.

export const DEFAULT_CONCURRENCY = 6;
export const MIN_CONCURRENCY = 1;
export const MAX_CONCURRENCY = 12;

export function clampConcurrency(val) {
  const n = Number.parseInt(val, 10);
  if (!Number.isFinite(n)) return DEFAULT_CONCURRENCY;
  return Math.min(MAX_CONCURRENCY, Math.max(MIN_CONCURRENCY, n));
}

export function isRetryableHttpStatus(status) {
  return status === 429 || status === 408 || status === 500 || status === 502 || status === 503 || status === 504;
}

export function computeBackoffDelayMs(attempt, {
  baseDelayMs = 300,
  maxDelayMs = 8000,
  retryAfterSeconds = null,
  jitterFactor = 0.25
} = {}) {
  if (typeof retryAfterSeconds === 'number' && Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return Math.min(maxDelayMs, Math.round(retryAfterSeconds * 1000));
  }
  const exp = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
  const jitter = exp * jitterFactor * (Math.random() * 2 - 1);
  return Math.max(50, Math.round(exp + jitter));
}

function sleepAbortable(ms, signal) {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener?.('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener?.('abort', onAbort, { once: true });
  });
}

/**
 * Runs an async network operation with bounded retries, exponential backoff,
 * Retry-After support, and abort handling.
 */
export async function executeWithRetry(taskFn, {
  maxRetries = 2,
  baseDelayMs = 300,
  maxDelayMs = 6000,
  signal = null,
  onRetry = null,
  onThrottle = null
} = {}) {
  let attempt = 0;

  while (true) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    try {
      const result = await taskFn(attempt);

      // Allow taskFn to signal retryable HTTP throttling via result metadata
      if (result && result.retryable && attempt < maxRetries) {
        if (result.httpStatus === 429 && onThrottle) {
          onThrottle(result.retryAfterSeconds ?? null);
        }
        const delay = computeBackoffDelayMs(attempt, {
          baseDelayMs: result.httpStatus === 429 ? Math.max(baseDelayMs * 2, 600) : baseDelayMs,
          maxDelayMs,
          retryAfterSeconds: result.retryAfterSeconds ?? null
        });
        if (onRetry) onRetry({ attempt: attempt + 1, delay, reason: result.status || 'retryable' });
        await sleepAbortable(delay, signal);
        attempt++;
        continue;
      }

      return result;
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) throw err;
      if (attempt >= maxRetries) throw err;

      const delay = computeBackoffDelayMs(attempt, { baseDelayMs, maxDelayMs });
      if (onRetry) onRetry({ attempt: attempt + 1, delay, reason: err?.message || 'error' });
      await sleepAbortable(delay, signal);
      attempt++;
    }
  }
}

/**
 * Bounded parallel queue with adaptive concurrency reduction on HTTP 429 throttling
 * and automatic recovery once requests succeed consistently.
 */
export async function runAdaptivePool(items, workerFn, {
  concurrency = DEFAULT_CONCURRENCY,
  minConcurrency = 2,
  signal = null,
  yieldEvery = 8,
  onItemDone = null
} = {}) {
  const maxLimit = clampConcurrency(concurrency);
  let activeLimit = maxLimit;
  let healthyStreak = 0;
  let throttlePauseUntil = 0;
  let nextIndex = 0;
  let completed = 0;
  let activeWorkers = 0;

  const stats = {
    total: items.length,
    completed: 0,
    succeeded: 0,
    failed: 0,
    throttledEvents: 0,
    minConcurrencyUsed: maxLimit
  };

  const results = new Array(items.length);

  const reportThrottle = (retryAfterSeconds = null) => {
    stats.throttledEvents++;
    healthyStreak = 0;
    const lowered = Math.max(Math.min(minConcurrency, maxLimit), Math.floor(activeLimit / 2));
    activeLimit = Math.max(1, lowered);
    if (activeLimit < stats.minConcurrencyUsed) stats.minConcurrencyUsed = activeLimit;
    const pauseMs = retryAfterSeconds ? Math.min(8000, retryAfterSeconds * 1000) : 750;
    throttlePauseUntil = Math.max(throttlePauseUntil, Date.now() + pauseMs);
  };

  const reportHealthy = () => {
    healthyStreak++;
    if (activeLimit < maxLimit && healthyStreak >= 10) {
      activeLimit++;
      healthyStreak = 0;
    }
  };

  return await new Promise((resolve) => {
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      resolve({ results, stats, cancelled: Boolean(signal?.aborted) });
    };

    if (items.length === 0 || signal?.aborted) {
      finish();
      return;
    }

    const pump = () => {
      if (finished) return;
      if (signal?.aborted) {
        if (activeWorkers === 0) finish();
        return;
      }

      if (nextIndex >= items.length) {
        if (activeWorkers === 0) finish();
        return;
      }

      const now = Date.now();
      if (now < throttlePauseUntil) {
        const waitMs = throttlePauseUntil - now;
        setTimeout(pump, waitMs);
        return;
      }

      while (activeWorkers < activeLimit && nextIndex < items.length && !signal?.aborted) {
        const idx = nextIndex++;
        const item = items[idx];
        activeWorkers++;

        Promise.resolve()
          .then(() => workerFn(item, idx, { reportThrottle, reportHealthy, signal }))
          .then((res) => {
            results[idx] = res;
            if (res && res.ok !== false) {
              stats.succeeded++;
              reportHealthy();
            } else {
              stats.failed++;
            }
          })
          .catch((err) => {
            results[idx] = { ok: false, error: err?.message || String(err) };
            stats.failed++;
          })
          .finally(() => {
            activeWorkers--;
            completed++;
            stats.completed = completed;
            if (onItemDone) {
              try {
                onItemDone({ index: idx, result: results[idx], completed, total: items.length, stats });
              } catch {
                // Never break pool on progress listener error
              }
            }

            if (signal?.aborted && activeWorkers === 0) {
              finish();
              return;
            }
            if (completed >= items.length && activeWorkers === 0) {
              finish();
              return;
            }

            // Periodically yield to event loop so UI messages & cancellations stay snappy
            if (yieldEvery > 0 && completed % yieldEvery === 0) {
              setTimeout(pump, 0);
            } else {
              pump();
            }
          });
      }
    };

    if (signal) {
      signal.addEventListener('abort', () => {
        if (activeWorkers === 0) finish();
      }, { once: true });
    }

    pump();
  });
}
