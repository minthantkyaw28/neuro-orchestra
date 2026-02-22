// API Service for ThoughtLink Backend Integration
// Handles communication with FastAPI backend for intent decisions

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export interface IntentRequest {
  case_id: string;
  line_id: number;
  station_id: number;
  robot_id: string;
  problem_type: 'defect_detected' | 'collision_risk' | 'quality_check' | 'ambiguous_state';
  context: Record<string, any>;
  timestamp: string;
}

export interface IntentResponse {
  decision: 'PROCEED' | 'STOP' | 'RETRY' | 'SKIP' | 'HUMAN_REQUIRED';
  confidence: number;
  reasoning: string;
  model_prediction: string;
  timestamp: string;
}

export interface ErrorCase {
  case_id: string;
  line_id: number;
  station_id: number;
  problem_type: string;
  status: 'pending' | 'resolved';
  decision?: IntentResponse;
  created_at: string;
  resolved_at?: string;
  latency_ms?: number;
}

export interface SystemStats {
  total_lines: number;
  active_lines: number;
  robots_supervised: number;
  pending_decisions: number;
  total_cases: number;
  resolved_cases: number;
  average_latency_ms: number;
  average_confidence: number;
  uptime_seconds: number;
}

export interface LineStatus {
  line_id: number;
  status: 'operational' | 'error' | 'idle';
  current_station: number;
  robots: string[];
  active_cases: number;
}

class APIService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = API_BASE_URL;
  }

  // Health check
  async healthCheck(): Promise<{ status: string; service: string }> {
    try {
      const response = await fetch(`${this.baseUrl}/`);
      if (!response.ok) throw new Error('Backend not responding');
      return await response.json();
    } catch (error) {
      console.error('Health check failed:', error);
      throw error;
    }
  }

  // Get system statistics
  async getStats(): Promise<SystemStats> {
    try {
      const response = await fetch(`${this.baseUrl}/api/stats`);
      if (!response.ok) throw new Error('Failed to fetch stats');
      return await response.json();
    } catch (error) {
      console.error('Failed to get stats:', error);
      throw error;
    }
  }

  // Get line statuses
  async getLineStatuses(): Promise<LineStatus[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/status/lines`);
      if (!response.ok) throw new Error('Failed to fetch line statuses');
      return await response.json();
    } catch (error) {
      console.error('Failed to get line statuses:', error);
      throw error;
    }
  }

  // Request intent decision
  async requestIntentDecision(request: IntentRequest): Promise<IntentResponse> {
    try {
      const startTime = performance.now();
      const response = await fetch(`${this.baseUrl}/api/intent/request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error(`Failed to request intent decision: ${response.statusText}`);
      }

      const data = await response.json();
      const latency = performance.now() - startTime;

      return {
        ...data,
        latency_ms: latency,
      };
    } catch (error) {
      console.error('Failed to request intent decision:', error);
      throw error;
    }
  }

  // Simulate production error for demo
  async simulateError(
    lineId: number,
    stationId: number,
    errorType: 'defect_detected' | 'collision_risk' | 'quality_check' | 'ambiguous_state'
  ): Promise<{ success: boolean; case_id: string }> {
    try {
      const response = await fetch(
        `${this.baseUrl}/api/simulate/error?line_id=${lineId}&station_id=${stationId}&error_type=${errorType}`,
        { method: 'POST' }
      );

      if (!response.ok) {
        throw new Error(`Failed to simulate error: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to simulate error:', error);
      throw error;
    }
  }

  // Get pending cases
  async getPendingCases(): Promise<ErrorCase[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/cases/pending`);
      if (!response.ok) throw new Error('Failed to fetch pending cases');
      return await response.json();
    } catch (error) {
      console.error('Failed to get pending cases:', error);
      return [];
    }
  }

  // Get resolved cases
  async getResolvedCases(limit: number = 10): Promise<ErrorCase[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/cases/resolved?limit=${limit}`);
      if (!response.ok) throw new Error('Failed to fetch resolved cases');
      return await response.json();
    } catch (error) {
      console.error('Failed to get resolved cases:', error);
      return [];
    }
  }
}

// Export singleton instance
export const apiService = new APIService();
