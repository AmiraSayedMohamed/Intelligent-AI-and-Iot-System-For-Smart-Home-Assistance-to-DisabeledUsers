import React, { useMemo, useState } from 'react';
import { Eye, Save } from 'lucide-react';
import EyeButton from '../components/EyeButton';
import { useEyeTracking } from '../context/EyeTrackingContext';

type CalibrationPoint = {
  id: string;
  x: number;
  y: number;
};

const POINTS: CalibrationPoint[] = [
  { id: 'p1', x: 10, y: 10 },
  { id: 'p2', x: 50, y: 10 },
  { id: 'p3', x: 90, y: 10 },
  { id: 'p4', x: 10, y: 50 },
  { id: 'p5', x: 50, y: 50 },
  { id: 'p6', x: 90, y: 50 },
  { id: 'p7', x: 10, y: 90 },
  { id: 'p8', x: 50, y: 90 },
  { id: 'p9', x: 90, y: 90 },
];

const Calibration: React.FC = () => {
  const { gaze, connectionStatus } = useEyeTracking();
  const [captured, setCaptured] = useState<Record<string, { x: number; y: number }>>({});

  const completion = useMemo(() => Math.round((Object.keys(captured).length / POINTS.length) * 100), [captured]);

  const capturePoint = (point: CalibrationPoint) => {
    if (!gaze) {
      return;
    }

    setCaptured((prev) => ({
      ...prev,
      [point.id]: gaze,
    }));
  };

  const saveCalibration = () => {
    localStorage.setItem('eyeCalibrationV1', JSON.stringify(captured));
  };

  return (
    <section className="min-h-screen bg-slate-950 text-white p-8 relative overflow-hidden">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Eye Calibration</h1>
            <p className="text-slate-300 mt-1">Look at each point, then blink once or click the point to capture.</p>
          </div>
          <div className="text-right">
            <div className="text-sm text-slate-400">Eye Connection</div>
            <div className="font-semibold uppercase tracking-wide">{connectionStatus}</div>
          </div>
        </div>

        <div className="mb-6 bg-slate-800 rounded-2xl p-4">
          <div className="text-sm text-slate-300 mb-2">Progress: {completion}%</div>
          <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500 transition-all duration-300" style={{ width: `${completion}%` }} />
          </div>
        </div>

        <div className="relative h-[70vh] border border-slate-700 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800">
          {POINTS.map((point) => {
            const isCaptured = Boolean(captured[point.id]);
            return (
              <button
                key={point.id}
                onClick={() => capturePoint(point)}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-2 transition-all duration-200 ${
                  isCaptured ? 'bg-emerald-500 border-emerald-300 scale-110' : 'bg-slate-900 border-slate-300'
                }`}
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
                aria-label={`Calibration ${point.id}`}
              />
            );
          })}

          {gaze && (
            <div
              className="absolute w-4 h-4 bg-cyan-400 rounded-full shadow-[0_0_20px_rgba(34,211,238,0.8)] -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${gaze.x * 100}%`, top: `${gaze.y * 100}%` }}
            />
          )}
        </div>

        <div className="mt-8 flex gap-4">
          <EyeButton onClick={saveCalibration} variant="success" className="w-56 h-16" label="Save">
            <Save size={20} />
          </EyeButton>
          <a href="/" className="inline-flex items-center px-6 py-4 rounded-2xl border border-slate-600 text-slate-100 hover:bg-slate-800">
            Back to Dashboard
          </a>
        </div>

        <div className="mt-6 text-sm text-slate-300 flex items-center gap-2">
          <Eye size={16} />
          <span>Saved data is local to this browser (localStorage: eyeCalibrationV1).</span>
        </div>
      </div>
    </section>
  );
};

export default Calibration;
