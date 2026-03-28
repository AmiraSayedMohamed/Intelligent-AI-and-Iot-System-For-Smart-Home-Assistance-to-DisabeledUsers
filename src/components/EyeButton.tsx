import React, { useState, useEffect } from 'react';
    import { motion } from 'framer-motion';
  import { useEyeTracking } from '../context/EyeTrackingContext';

    interface EyeButtonProps {
      onClick: () => void;
      children: React.ReactNode;
      className?: string;
      variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'ghost';
      isActive?: boolean;
      label?: string;
      dwellMs?: number;
      enableDwell?: boolean;
    }

    const EyeButton: React.FC<EyeButtonProps> = ({ 
      onClick, 
      children, 
      className = '', 
      variant = 'primary',
      isActive = false,
      label,
      dwellMs = 1500,
      enableDwell = false,
    }) => {
      const [progress, setProgress] = useState(0);
      const [isFocusedByGaze, setIsFocusedByGaze] = useState(false);
      const { gaze, blinkSignal, activeControlEye } = useEyeTracking();
      const lastConsumedBlinkRef = React.useRef(0);

      useEffect(() => {
        let interval: number;
        if (isFocusedByGaze && enableDwell) {
          interval = window.setInterval(() => {
            setProgress((prev) => {
              if (prev >= 100) {
                onClick();
                return 0;
              }
              return prev + 50 / (dwellMs / 100);
            });
          }, 50);
        } else {
          setProgress(0);
        }
        return () => clearInterval(interval);
      }, [isFocusedByGaze, onClick, dwellMs, enableDwell]);

      useEffect(() => {
        if (!gaze) {
          setIsFocusedByGaze(false);
          return;
        }

        const id = window.requestAnimationFrame(() => {
          const button = buttonRef.current;
          if (!button) {
            return;
          }

          const rect = button.getBoundingClientRect();
          const px = gaze.x * window.innerWidth;
          const py = gaze.y * window.innerHeight;
          const inside = px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom;
          setIsFocusedByGaze(inside);
        });

        return () => window.cancelAnimationFrame(id);
      }, [gaze]);

      useEffect(() => {
        if (blinkSignal.count <= lastConsumedBlinkRef.current) {
          return;
        }

        // Consume every blink once globally. Trigger click only if focused now.
        if (isFocusedByGaze && blinkSignal.eye === activeControlEye) {
          onClick();
          setProgress(0);
        }
        lastConsumedBlinkRef.current = blinkSignal.count;
      }, [blinkSignal, activeControlEye, isFocusedByGaze, onClick]);

      const buttonRef = React.useRef<HTMLButtonElement>(null);

      const variants = {
        primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        danger: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        success: 'bg-emerald-600 text-white hover:bg-emerald-700',
        ghost: 'bg-transparent border-2 border-border hover:bg-accent hover:text-accent-foreground'
      };

      return (
        <button
          ref={buttonRef}
          onClick={onClick}
          className={`relative group flex flex-col items-center justify-center p-6 rounded-2xl transition-all duration-300 transform active:scale-95 overflow-hidden ${variants[variant]} ${isActive || isFocusedByGaze ? 'ring-4 ring-offset-2 ring-primary' : ''} ${className}`}
        >
          {/* Dwell Progress Overlay */}
          {isFocusedByGaze && (
            <div 
              className="absolute bottom-0 left-0 h-1.5 bg-white/40 transition-all duration-100 ease-linear"
              style={{ width: `${progress}%` }}
            />
          )}
          
          <div className="relative z-10 flex flex-col items-center gap-2">
            {children}
            {label && <span className="text-xs font-medium uppercase tracking-wider opacity-80">{label}</span>}
          </div>
        </button>
      );
    };

    export default EyeButton;