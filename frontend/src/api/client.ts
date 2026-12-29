/**
 * TruthLens AI - API Client
 * Manages communication with the FastAPI backend.
 */

import type { HealthCheckResponse } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export interface HealthCheckResult {
  success: boolean;
  data: HealthCheckResponse | null;
  latencyMs: number;
  error?: string;
}

export async function fetchHealthStatus(): Promise<HealthCheckResult> {
  const startTime = performance.now();
  const url = `${API_BASE_URL}/api/health`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    const latencyMs = Math.round(performance.now() - startTime);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data: HealthCheckResponse = await response.json();
    return {
      success: true,
      data,
      latencyMs,
    };
  } catch (err: unknown) {
    const latencyMs = Math.round(performance.now() - startTime);
    const errorMessage = err instanceof Error ? err.message : 'Unknown network error';
    return {
      success: false,
      data: null,
      latencyMs,
      error: errorMessage,
    };
  }
}
