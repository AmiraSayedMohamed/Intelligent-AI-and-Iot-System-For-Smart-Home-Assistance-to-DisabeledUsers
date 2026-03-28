import React from 'react';
    import { motion } from 'framer-motion';

    interface DeviceCardProps {
      title: string;
      icon: React.ReactNode;
      children: React.ReactNode;
      className?: string;
    }

    const DeviceCard: React.FC<DeviceCardProps> = ({ title, icon, children, className = '' }) => {
      return (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`bg-card border border-border/50 rounded-[2.5rem] p-10 shadow-xl flex flex-col gap-8 h-full ${className}`}
        >
          <div className="flex items-center gap-4 border-b border-border/30 pb-6">
            <div className="p-4 bg-primary/5 rounded-2xl text-primary">
              {icon}
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground/90">{title}</h2>
          </div>
          <div className="flex-1 flex flex-col justify-center">
            {children}
          </div>
        </motion.div>
      );
    };

    export default DeviceCard;