import { apiClient } from './apiClient';
import type { DeviceCommand, DeviceState, LightsState } from '../types/devices';

type LightsResponse = {
  success?: boolean;
  lights?: LightsState;
  state?: DeviceState;
};

export type EyeBridgeStatus = {
  running: boolean;
  managed: boolean;
  pid: number | null;
  host: string;
  port: number;
  portOpen: boolean;
  script: string;
  logPath: string;
};

export async function fetchLightsState(): Promise<LightsState> {
  const data = await apiClient.get<{ lights: LightsState }>('/api/lights');
  return data.lights;
}

export async function fetchSystemState(): Promise<DeviceState> {
  const data = await apiClient.get<{ state: DeviceState }>('/api/state');
  return data.state;
}

export async function executeCommand(command: DeviceCommand): Promise<DeviceState> {
  const data = await apiClient.post<LightsResponse>('/api/commands', command);
  if (!data.state) {
    throw new Error('Invalid command response: missing state');
  }
  return data.state;
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const health = await apiClient.get<{ ok: boolean; blynkConfigured: boolean }>('/health');
    return health.ok;
  } catch {
    return false;
  }
}

export async function getEyeBridgeStatus(): Promise<EyeBridgeStatus> {
  return apiClient.get<EyeBridgeStatus>('/api/eye-bridge/status');
}

export async function startEyeBridge(): Promise<EyeBridgeStatus> {
  return apiClient.post<EyeBridgeStatus>('/api/eye-bridge/start');
}

export async function stopEyeBridge(): Promise<EyeBridgeStatus> {
  return apiClient.post<EyeBridgeStatus>('/api/eye-bridge/stop');
}
