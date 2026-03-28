import type { DeviceAction, DeviceState } from '../types/devices';

export function deviceReducer(state: DeviceState, action: DeviceAction): DeviceState {
  switch (action.type) {
    case 'STATE_REPLACE':
      return action.payload;
    case 'LIGHTS_REPLACE':
      return {
        ...state,
        lights: action.payload,
      };
    case 'LIGHT_TOGGLE_LOCAL':
      return {
        ...state,
        lights: {
          ...state.lights,
          [action.payload]: !state.lights[action.payload],
        },
      };
    case 'AC_TEMP_CHANGE':
      return {
        ...state,
        ac: {
          ...state.ac,
          temp: Math.max(16, Math.min(30, state.ac.temp + action.payload)),
        },
      };
    case 'AC_POWER_TOGGLE':
      return {
        ...state,
        ac: {
          ...state.ac,
          power: !state.ac.power,
        },
      };
    case 'TV_CHANNEL_CHANGE':
      return {
        ...state,
        tv: {
          ...state.tv,
          channel: Math.max(1, state.tv.channel + action.payload),
        },
      };
    case 'TV_VOLUME_CHANGE':
      return {
        ...state,
        tv: {
          ...state.tv,
          volume: Math.max(0, Math.min(100, state.tv.volume + action.payload)),
        },
      };
    case 'TV_POWER_TOGGLE':
      return {
        ...state,
        tv: {
          ...state.tv,
          power: !state.tv.power,
        },
      };
    case 'DOOR_TOGGLE':
      return {
        ...state,
        doorLocked: !state.doorLocked,
      };
    default:
      return state;
  }
}
