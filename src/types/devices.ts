export type LightColor = 'red' | 'green' | 'blue';

export interface LightsState {
  red: boolean;
  green: boolean;
  blue: boolean;
}

export interface AcState {
  power: boolean;
  temp: number;
}

export interface TvState {
  power: boolean;
  volume: number;
  channel: number;
}

export interface DeviceState {
  lights: LightsState;
  ac: AcState;
  tv: TvState;
  doorLocked: boolean;
}

export type DeviceAction =
  | { type: 'STATE_REPLACE'; payload: DeviceState }
  | { type: 'LIGHTS_REPLACE'; payload: LightsState }
  | { type: 'LIGHT_TOGGLE_LOCAL'; payload: LightColor }
  | { type: 'AC_TEMP_CHANGE'; payload: number }
  | { type: 'AC_POWER_TOGGLE' }
  | { type: 'TV_CHANNEL_CHANGE'; payload: number }
  | { type: 'TV_VOLUME_CHANGE'; payload: number }
  | { type: 'TV_POWER_TOGGLE' }
  | { type: 'DOOR_TOGGLE' };

export type DeviceCommand =
  | { action: 'light.toggle'; color: LightColor }
  | { action: 'light.set'; color: LightColor; value: boolean }
  | { action: 'ac.power.toggle' }
  | { action: 'ac.temp.change'; delta: number }
  | { action: 'tv.power.toggle' }
  | { action: 'tv.channel.change'; delta: number }
  | { action: 'tv.volume.change'; delta: number }
  | { action: 'door.toggle' };

export const initialDeviceState: DeviceState = {
  lights: { red: false, green: false, blue: false },
  ac: { power: true, temp: 22 },
  tv: { power: false, volume: 15, channel: 1 },
  doorLocked: true,
};
