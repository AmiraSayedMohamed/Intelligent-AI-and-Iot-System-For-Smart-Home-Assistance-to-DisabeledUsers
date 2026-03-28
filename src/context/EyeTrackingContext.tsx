import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

type EyeConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';
type BlinkEye = 'left' | 'right' | 'both';
type ControlEye = 'left' | 'right';

interface EyeTrackingState {
  gaze: { x: number; y: number } | null;
  blinkSignal: { count: number; eye: BlinkEye | null };
  connectionStatus: EyeConnectionStatus;
  activeControlEye: ControlEye;
  setActiveControlEye: (eye: ControlEye) => void;
}

const EyeTrackingContext = createContext<EyeTrackingState>({
  gaze: null,
  blinkSignal: { count: 0, eye: null },
  connectionStatus: 'disconnected',
  activeControlEye: 'left',
  setActiveControlEye: () => {},
});

const EYE_WS_URL = import.meta.env.VITE_EYE_WS_URL || 'ws://127.0.0.1:8765';

export const EyeTrackingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [gaze, setGaze] = useState<{ x: number; y: number } | null>(null);
  const [blinkSignal, setBlinkSignal] = useState<{ count: number; eye: BlinkEye | null }>({ count: 0, eye: null });
  const [connectionStatus, setConnectionStatus] = useState<EyeConnectionStatus>('connecting');
  const [activeControlEye, setActiveControlEye] = useState<ControlEye>('left');

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | undefined;

    const connect = () => {
      setConnectionStatus('connecting');
      ws = new WebSocket(EYE_WS_URL);

      ws.onopen = () => {
        setConnectionStatus('connected');
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === 'gaze' && typeof data.x === 'number' && typeof data.y === 'number') {
            setGaze({
              x: Math.max(0, Math.min(1, data.x)),
              y: Math.max(0, Math.min(1, data.y)),
            });
          }

          if (data.type === 'blink' && (data.eye === 'left' || data.eye === 'right' || data.eye === 'both')) {
            setBlinkSignal((prev) => ({ count: prev.count + 1, eye: data.eye }));
          }
        } catch {
          // ignore malformed payloads
        }
      };

      ws.onerror = () => {
        setConnectionStatus('error');
      };

      ws.onclose = () => {
        setConnectionStatus('disconnected');
        reconnectTimer = window.setTimeout(connect, 2000);
      };
    };

    connect();

    return () => {
      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
      }
      ws?.close();
    };
  }, []);

  const value = useMemo(
    () => ({
      gaze,
      blinkSignal,
      connectionStatus,
      activeControlEye,
      setActiveControlEye,
    }),
    [gaze, blinkSignal, connectionStatus, activeControlEye]
  );

  return <EyeTrackingContext.Provider value={value}>{children}</EyeTrackingContext.Provider>;
};

export function useEyeTracking(): EyeTrackingState {
  return useContext(EyeTrackingContext);
}
