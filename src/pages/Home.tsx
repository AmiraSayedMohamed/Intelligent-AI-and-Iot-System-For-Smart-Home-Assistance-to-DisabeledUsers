  import React, { useEffect, useReducer, useRef, useState } from 'react';
    import { motion, AnimatePresence } from 'framer-motion';
    import { 
      Lightbulb, 
      Thermometer, 
      Tv, 
      Lock, 
      MessageSquare, 
      ChevronLeft, 
      ChevronRight, 
      Clock, 
      Activity,
      Power,
      Plus,
      Minus,
      Volume2,
      MonitorPlay,
      Unlock,
      MousePointer2,
      Eye
    } from 'lucide-react';
    import DeviceCard from '../components/DeviceCard';
    import EyeButton from '../components/EyeButton';
    import EyeKeyboard from '../components/EyeKeyboard';
    import { format } from 'date-fns';
    import { toast } from 'react-toastify';
    import { deviceReducer } from '../state/deviceReducer';
    import { checkBackendHealth, executeCommand, fetchSystemState, getEyeBridgeStatus, startEyeBridge, stopEyeBridge } from '../services/deviceCommands';
    import { initialDeviceState } from '../types/devices';
    import type { DeviceCommand, LightColor } from '../types/devices';
    import { useEyeTracking } from '../context/EyeTrackingContext';

    const SECTIONS = ['LIGHTS', 'CLIMATE', 'ENTERTAINMENT', 'SECURITY', 'COMMUNICATION'];

    export default function Home() {
      const [activeSection, setActiveSection] = useState(0);
      const [time, setTime] = useState(new Date());
      const [deviceState, dispatch] = useReducer(deviceReducer, initialDeviceState);
      const [backendOnline, setBackendOnline] = useState(false);
      const [eyeBridgeRunning, setEyeBridgeRunning] = useState(false);
      const [eyeBridgeBusy, setEyeBridgeBusy] = useState(false);
      const {
        connectionStatus: eyeConnectionStatus,
        gaze,
        blinkSignal,
        activeControlEye,
        setActiveControlEye,
      } = useEyeTracking();
      const [showEyeSwitchModal, setShowEyeSwitchModal] = useState(false);
      const [eyeSwitchFocus, setEyeSwitchFocus] = useState<'left' | 'right' | 'cancel' | null>(null);
      const leftChoiceRef = useRef<HTMLButtonElement>(null);
      const rightChoiceRef = useRef<HTMLButtonElement>(null);
      const cancelChoiceRef = useRef<HTMLButtonElement>(null);
      const lastHandledSwitchBlinkRef = useRef(0);

      useEffect(() => {
        const timer = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(timer);
      }, []);

      useEffect(() => {
        const initializeLights = async () => {
          const healthOk = await checkBackendHealth();
          setBackendOnline(healthOk);

          if (!healthOk) {
            toast.warn('Backend is offline. Lights are currently local-only.');
            return;
          }

          try {
            const state = await fetchSystemState();
            dispatch({ type: 'STATE_REPLACE', payload: state });
            const eyeBridge = await getEyeBridgeStatus();
            setEyeBridgeRunning(eyeBridge.running);
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Unable to sync light state';
            toast.error(message);
          }
        };

        initializeLights();
      }, []);

      const handleLightToggle = async (color: LightColor) => {
        // Optimistic update for responsive UX, rollback on failure.
        dispatch({ type: 'LIGHT_TOGGLE_LOCAL', payload: color });

        try {
          const state = await executeCommand({ action: 'light.toggle', color });
          dispatch({ type: 'STATE_REPLACE', payload: state });
          setBackendOnline(true);
        } catch (error) {
          dispatch({ type: 'LIGHT_TOGGLE_LOCAL', payload: color });
          setBackendOnline(false);
          const message = error instanceof Error ? error.message : 'Failed to send light command';
          toast.error(message);
        }
      };

      const runBackendCommand = async (command: DeviceCommand, fallbackAction: () => void) => {
        fallbackAction();
        try {
          const state = await executeCommand(command);
          dispatch({ type: 'STATE_REPLACE', payload: state });
          setBackendOnline(true);
        } catch (error) {
          setBackendOnline(false);
          const message = error instanceof Error ? error.message : 'Failed to send command';
          toast.error(message);
        }
      };

      const toggleEyeBridge = async () => {
        setEyeBridgeBusy(true);
        try {
          const status = eyeBridgeRunning ? await stopEyeBridge() : await startEyeBridge();
          setEyeBridgeRunning(status.running);
          toast.success(status.running ? 'Eye Python started.' : 'Eye Python stopped.');
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to toggle eye service';
          toast.error(message);
        } finally {
          setEyeBridgeBusy(false);
        }
      };

      const nextSection = () => setActiveSection((prev) => (prev + 1) % SECTIONS.length);
      const prevSection = () => setActiveSection((prev) => (prev - 1 + SECTIONS.length) % SECTIONS.length);

      useEffect(() => {
        if (!showEyeSwitchModal || !gaze) {
          setEyeSwitchFocus(null);
          return;
        }

        const px = gaze.x * window.innerWidth;
        const py = gaze.y * window.innerHeight;
        const choices: Array<{ key: 'left' | 'right' | 'cancel'; el: HTMLButtonElement | null }> = [
          { key: 'left', el: leftChoiceRef.current },
          { key: 'right', el: rightChoiceRef.current },
          { key: 'cancel', el: cancelChoiceRef.current },
        ];

        const focused = choices.find((choice) => {
          if (!choice.el) {
            return false;
          }
          const rect = choice.el.getBoundingClientRect();
          return px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom;
        });

        setEyeSwitchFocus(focused?.key ?? null);
      }, [showEyeSwitchModal, gaze]);

      useEffect(() => {
        if (!showEyeSwitchModal) {
          return;
        }

        if (blinkSignal.count <= lastHandledSwitchBlinkRef.current) {
          return;
        }

        // Confirm mode choice with either left or right eye blink while focusing an option.
        if (blinkSignal.eye !== 'left' && blinkSignal.eye !== 'right') {
          lastHandledSwitchBlinkRef.current = blinkSignal.count;
          return;
        }

        if (!eyeSwitchFocus) {
          lastHandledSwitchBlinkRef.current = blinkSignal.count;
          return;
        }

        if (eyeSwitchFocus === 'left') {
          setActiveControlEye('left');
          setShowEyeSwitchModal(false);
          toast.success('Control switched to LEFT eye.');
        } else if (eyeSwitchFocus === 'right') {
          setActiveControlEye('right');
          setShowEyeSwitchModal(false);
          toast.success('Control switched to RIGHT eye.');
        } else {
          setShowEyeSwitchModal(false);
        }

        lastHandledSwitchBlinkRef.current = blinkSignal.count;
      }, [showEyeSwitchModal, blinkSignal, eyeSwitchFocus, setActiveControlEye]);

      return (
        <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col overflow-hidden font-sans">
          {/* Header */}
          <header className="px-12 py-10 bg-white border-b border-slate-200/60 shadow-sm">
            <div className="max-w-7xl mx-auto flex justify-between items-end">
              <div className="space-y-2">
                <h1 className="text-4xl font-bold tracking-tight text-slate-900 font-serif">
                  Intelligent AI and IoT System
                </h1>
                <p className="text-lg text-slate-500 font-medium">
                  Smart Home Assistance for Disabled Users
                </p>
              </div>
              
              <div className="flex items-center gap-6">
                <a href="/calibration" className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
                  Eye Calibration
                </a>
                <button
                  onClick={() => setShowEyeSwitchModal(true)}
                  className="px-4 py-2 rounded-xl border border-indigo-300 bg-indigo-50 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                >
                  Choose Control Eye
                </button>
                <button
                  onClick={toggleEyeBridge}
                  disabled={eyeBridgeBusy || !backendOnline}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors border ${eyeBridgeRunning ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100' : 'bg-cyan-50 text-cyan-700 border-cyan-200 hover:bg-cyan-100'} disabled:opacity-60 disabled:cursor-not-allowed`}
                >
                  {eyeBridgeBusy ? 'Working...' : eyeBridgeRunning ? 'Stop Eye Python' : 'Start Eye Python'}
                </button>
                <div className="text-right">
                  <div className="flex items-center gap-2 text-slate-400 mb-1 justify-end">
                    <Clock size={18} />
                    <span className="text-sm font-bold uppercase tracking-widest">Current Time</span>
                  </div>
                  <div className="text-4xl font-mono font-bold text-slate-800">
                    {format(time, 'HH:mm:ss')}
                  </div>
                </div>
                
                <div className={`px-6 py-3 rounded-2xl flex items-center gap-3 ${backendOnline ? 'bg-emerald-50 border border-emerald-100' : 'bg-amber-50 border border-amber-100'}`}>
                  <div className={`w-3 h-3 rounded-full animate-pulse ${backendOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  <div>
                    <div className={`text-[10px] font-bold uppercase tracking-widest ${backendOnline ? 'text-emerald-600' : 'text-amber-600'}`}>System Status</div>
                    <div className={`text-sm font-bold ${backendOnline ? 'text-emerald-700' : 'text-amber-700'}`}>{backendOnline ? 'ONLINE & CONNECTED' : 'OFFLINE / LOCAL MODE'}</div>
                  </div>
                </div>

                <div className={`px-6 py-3 rounded-2xl flex items-center gap-3 ${eyeConnectionStatus === 'connected' ? 'bg-cyan-50 border border-cyan-100' : 'bg-slate-100 border border-slate-200'}`}>
                  <div className={`w-3 h-3 rounded-full animate-pulse ${eyeConnectionStatus === 'connected' ? 'bg-cyan-500' : 'bg-slate-500'}`} />
                  <div>
                    <div className={`text-[10px] font-bold uppercase tracking-widest ${eyeConnectionStatus === 'connected' ? 'text-cyan-700' : 'text-slate-600'}`}>Eye Tracking</div>
                    <div className={`text-sm font-bold uppercase ${eyeConnectionStatus === 'connected' ? 'text-cyan-800' : 'text-slate-700'}`}>
                      {eyeConnectionStatus} / {eyeBridgeRunning ? 'python-on' : 'python-off'} / control-{activeControlEye}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 flex items-center justify-center p-8">
            <div className="relative w-full max-w-6xl h-[600px]">
              {/* Navigation Controls */}
              <div className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20">
                <EyeButton onClick={prevSection} variant="ghost" className="w-24 h-48 rounded-full" label="Prev">
                  <ChevronLeft size={48} strokeWidth={3} />
                </EyeButton>
              </div>
              
              <div className="absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 z-20">
                <EyeButton onClick={nextSection} variant="ghost" className="w-24 h-48 rounded-full" label="Next">
                  <ChevronRight size={48} strokeWidth={3} />
                </EyeButton>
              </div>

              {/* Section Content */}
              <div className="w-full h-full">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSection}
                  initial={{ opacity: 0, x: 50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -50 }}
                  transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                  className="h-full"
                >
                  {activeSection === 0 && (
                    <DeviceCard title="Lighting Control" icon={<Lightbulb size={32} />}>
                      <div className="grid grid-cols-3 gap-8">
                        <EyeButton 
                          onClick={() => handleLightToggle('red')}
                          variant={deviceState.lights.red ? 'danger' : 'ghost'}
                          className="h-64"
                          label={deviceState.lights.red ? 'RED ON' : 'RED OFF'}
                        >
                          <div className={`w-16 h-16 rounded-full blur-xl transition-all duration-500 ${deviceState.lights.red ? 'bg-red-500 opacity-100 scale-125' : 'bg-red-500/20 opacity-50'}`} />
                          <Lightbulb size={48} className={deviceState.lights.red ? 'text-white' : 'text-red-500'} />
                        </EyeButton>
                        
                        <EyeButton 
                          onClick={() => handleLightToggle('green')}
                          variant={deviceState.lights.green ? 'success' : 'ghost'}
                          className="h-64"
                          label={deviceState.lights.green ? 'GREEN ON' : 'GREEN OFF'}
                        >
                          <div className={`w-16 h-16 rounded-full blur-xl transition-all duration-500 ${deviceState.lights.green ? 'bg-emerald-500 opacity-100 scale-125' : 'bg-emerald-500/20 opacity-50'}`} />
                          <Lightbulb size={48} className={deviceState.lights.green ? 'text-white' : 'text-emerald-500'} />
                        </EyeButton>

                        <EyeButton 
                          onClick={() => handleLightToggle('blue')}
                          variant={deviceState.lights.blue ? 'primary' : 'ghost'}
                          className="h-64"
                          label={deviceState.lights.blue ? 'BLUE ON' : 'BLUE OFF'}
                        >
                          <div className={`w-16 h-16 rounded-full blur-xl transition-all duration-500 ${deviceState.lights.blue ? 'bg-blue-500 opacity-100 scale-125' : 'bg-blue-500/20 opacity-50'}`} />
                          <Lightbulb size={48} className={deviceState.lights.blue ? 'text-white' : 'text-blue-500'} />
                        </EyeButton>
                      </div>
                    </DeviceCard>
                  )}

                  {activeSection === 1 && (
                    <DeviceCard title="Climate Control" icon={<Thermometer size={32} />}>
                      <div className="flex items-center justify-around gap-12">
                        <div className="flex flex-col items-center gap-4">
                          <EyeButton
                            onClick={() => runBackendCommand({ action: 'ac.temp.change', delta: 1 }, () => dispatch({ type: 'AC_TEMP_CHANGE', payload: 1 }))}
                            variant="ghost"
                            className="w-32 h-32"
                            label="Warmer"
                          >
                            <Plus size={40} />
                          </EyeButton>
                          <EyeButton
                            onClick={() => runBackendCommand({ action: 'ac.temp.change', delta: -1 }, () => dispatch({ type: 'AC_TEMP_CHANGE', payload: -1 }))}
                            variant="ghost"
                            className="w-32 h-32"
                            label="Cooler"
                          >
                            <Minus size={40} />
                          </EyeButton>
                        </div>
                        
                        <div className="text-center space-y-2">
                          <div className="text-9xl font-mono font-bold text-primary tracking-tighter">
                            {deviceState.ac.temp}°
                          </div>
                          <div className="text-xl font-bold text-muted-foreground uppercase tracking-widest">Target Temperature</div>
                        </div>

                        <EyeButton 
                          onClick={() => runBackendCommand({ action: 'ac.power.toggle' }, () => dispatch({ type: 'AC_POWER_TOGGLE' }))}
                          variant={deviceState.ac.power ? 'success' : 'danger'}
                          className="w-48 h-48 rounded-full"
                          label={deviceState.ac.power ? 'AC ACTIVE' : 'AC OFF'}
                        >
                          <Power size={64} />
                        </EyeButton>
                      </div>
                    </DeviceCard>
                  )}

                  {activeSection === 2 && (
                    <DeviceCard title="Entertainment" icon={<Tv size={32} />}>
                      <div className="grid grid-cols-2 gap-12">
                        <div className="space-y-6">
                          <div className="flex justify-between items-center bg-slate-100 p-6 rounded-3xl">
                            <span className="text-lg font-bold text-slate-500">CHANNEL</span>
                            <span className="text-4xl font-mono font-bold text-primary">{deviceState.tv.channel.toString().padStart(2, '0')}</span>
                          </div>
                          <div className="flex gap-4">
                            <EyeButton
                              onClick={() => runBackendCommand({ action: 'tv.channel.change', delta: 1 }, () => dispatch({ type: 'TV_CHANNEL_CHANGE', payload: 1 }))}
                              variant="ghost"
                              className="flex-1 h-32"
                              label="CH +"
                            >
                              <ChevronRight size={32} />
                            </EyeButton>
                            <EyeButton
                              onClick={() => runBackendCommand({ action: 'tv.channel.change', delta: -1 }, () => dispatch({ type: 'TV_CHANNEL_CHANGE', payload: -1 }))}
                              variant="ghost"
                              className="flex-1 h-32"
                              label="CH -"
                            >
                              <ChevronLeft size={32} />
                            </EyeButton>
                          </div>
                        </div>
                        
                        <div className="space-y-6">
                          <div className="flex justify-between items-center bg-slate-100 p-6 rounded-3xl">
                            <span className="text-lg font-bold text-slate-500">VOLUME</span>
                            <span className="text-4xl font-mono font-bold text-primary">{deviceState.tv.volume}%</span>
                          </div>
                          <div className="flex gap-4">
                            <EyeButton
                              onClick={() => runBackendCommand({ action: 'tv.volume.change', delta: 5 }, () => dispatch({ type: 'TV_VOLUME_CHANGE', payload: 5 }))}
                              variant="ghost"
                              className="flex-1 h-32"
                              label="VOL +"
                            >
                              <Plus size={32} />
                            </EyeButton>
                            <EyeButton
                              onClick={() => runBackendCommand({ action: 'tv.volume.change', delta: -5 }, () => dispatch({ type: 'TV_VOLUME_CHANGE', payload: -5 }))}
                              variant="ghost"
                              className="flex-1 h-32"
                              label="VOL -"
                            >
                              <Minus size={32} />
                            </EyeButton>
                          </div>
                        </div>
                        
                        <div className="col-span-2 flex justify-center">
                          <EyeButton 
                            onClick={() => runBackendCommand({ action: 'tv.power.toggle' }, () => dispatch({ type: 'TV_POWER_TOGGLE' }))}
                            variant={deviceState.tv.power ? 'success' : 'danger'}
                            className="w-full h-24"
                            label={deviceState.tv.power ? 'TV POWER ON' : 'TV POWER OFF'}
                          >
                            <MonitorPlay size={32} />
                          </EyeButton>
                        </div>
                      </div>
                    </DeviceCard>
                  )}

                  {activeSection === 3 && (
                    <DeviceCard title="Security & Access" icon={<Lock size={32} />}>
                      <div className="flex flex-col items-center justify-center gap-12">
                        <div className={`p-12 rounded-full transition-all duration-500 ${deviceState.doorLocked ? 'bg-red-50 text-red-500' : 'bg-emerald-50 text-emerald-500'}`}>
                          {deviceState.doorLocked ? <Lock size={120} strokeWidth={1.5} /> : <Unlock size={120} strokeWidth={1.5} />}
                        </div>
                        
                        <div className="text-center">
                          <h3 className={`text-4xl font-bold mb-2 ${deviceState.doorLocked ? 'text-red-600' : 'text-emerald-600'}`}>
                            {deviceState.doorLocked ? 'DOOR LOCKED' : 'DOOR UNLOCKED'}
                          </h3>
                          <p className="text-slate-500 font-medium">Main Entrance Security System</p>
                        </div>

                        <EyeButton 
                          onClick={() => runBackendCommand({ action: 'door.toggle' }, () => dispatch({ type: 'DOOR_TOGGLE' }))}
                          variant={deviceState.doorLocked ? 'success' : 'danger'}
                          className="w-full max-w-md h-24"
                          label={deviceState.doorLocked ? 'UNLOCK DOOR' : 'LOCK DOOR'}
                        >
                          {deviceState.doorLocked ? 'AUTHORIZE ENTRY' : 'SECURE ENTRANCE'}
                        </EyeButton>
                      </div>
                    </DeviceCard>
                  )}

                  {activeSection === 4 && (
                    <DeviceCard title="Communication Center" icon={<MessageSquare size={32} />}>
                      <EyeKeyboard />
                    </DeviceCard>
                  )}
                </motion.div>
              </AnimatePresence>
              </div>
            </div>
          </main>

          {/* Footer Hint */}
          <footer className="bg-white border-t border-slate-200 py-6 px-12">
            <div className="max-w-7xl mx-auto flex justify-between items-center">
              <div className="flex items-center gap-4 text-slate-500">
                <Activity size={20} className="text-primary animate-pulse" />
                <span className="font-bold tracking-wide text-sm">EYE CONTROL HINT:</span>
                <span className="text-sm font-medium">Look at a button to focus, then blink to confirm or keep gaze for 1.5 seconds.</span>
              </div>
              
              <div className="flex gap-2">
                {SECTIONS.map((s, i) => (
                  <div 
                    key={s} 
                    className={`h-2 rounded-full transition-all duration-500 ${activeSection === i ? 'w-12 bg-primary' : 'w-2 bg-slate-200'}`} 
                  />
                ))}
              </div>
            </div>
          </footer>

          {eyeBridgeRunning && gaze && (
            <motion.div
              className="pointer-events-none fixed z-[9999]"
              style={{
                left: `${gaze.x * 100}%`,
                top: `${gaze.y * 100}%`,
              }}
              initial={false}
              animate={{
                x: 0,
                y: 0,
              }}
              transition={{ type: 'spring', stiffness: 450, damping: 35, mass: 0.25 }}
            >
              <div className="relative -translate-x-1 -translate-y-1">
                <div className="absolute -inset-3 rounded-full bg-cyan-400/20 animate-pulse" />
                <MousePointer2 size={24} className="relative text-cyan-500 drop-shadow-[0_0_10px_rgba(6,182,212,0.8)]" />
              </div>
            </motion.div>
          )}

          {showEyeSwitchModal && (
            <div className="fixed inset-0 z-[10000] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-xl rounded-3xl bg-white border border-slate-200 shadow-2xl p-8">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-cyan-100 text-cyan-700 flex items-center justify-center">
                    <Eye size={24} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-slate-900">Choose Control Eye</h3>
                    <p className="text-sm text-slate-500">Look at Left Eye / Right Eye / Cancel, then wink with left or right eye to confirm.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
                  <button
                    ref={leftChoiceRef}
                    onClick={() => {
                      setActiveControlEye('left');
                      setShowEyeSwitchModal(false);
                      toast.success('Control switched to LEFT eye.');
                    }}
                    className={`h-16 rounded-2xl border text-cyan-700 font-bold transition-colors ${eyeSwitchFocus === 'left' ? 'border-cyan-500 bg-cyan-100 ring-4 ring-cyan-200' : 'border-cyan-200 bg-cyan-50 hover:bg-cyan-100'}`}
                  >
                    Left Eye
                  </button>
                  <button
                    ref={rightChoiceRef}
                    onClick={() => {
                      setActiveControlEye('right');
                      setShowEyeSwitchModal(false);
                      toast.success('Control switched to RIGHT eye.');
                    }}
                    className={`h-16 rounded-2xl border text-indigo-700 font-bold transition-colors ${eyeSwitchFocus === 'right' ? 'border-indigo-500 bg-indigo-100 ring-4 ring-indigo-200' : 'border-indigo-200 bg-indigo-50 hover:bg-indigo-100'}`}
                  >
                    Right Eye
                  </button>
                  <button
                    ref={cancelChoiceRef}
                    onClick={() => setShowEyeSwitchModal(false)}
                    className={`h-16 rounded-2xl border text-slate-700 font-bold transition-colors ${eyeSwitchFocus === 'cancel' ? 'border-slate-500 bg-slate-200 ring-4 ring-slate-300' : 'border-slate-200 bg-slate-50 hover:bg-slate-100'}`}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }