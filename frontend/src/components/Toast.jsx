import React from 'react';
import { useSecurity } from '../context/SecurityContext';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export default function Toast() {
  const { toasts, removeToast } = useSecurity();

  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-md w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        let borderClass = 'border-charcoal-700 bg-charcoal-800 text-charcoal-100';
        let Icon = Info;
        let iconColor = 'text-lavender';

        if (toast.type === 'success') {
          borderClass = 'border-cyber-green/40 bg-charcoal-800/95 text-white shadow-card-glow';
          Icon = CheckCircle2;
          iconColor = 'text-cyber-green';
        } else if (toast.type === 'error') {
          borderClass = 'border-cyber-red/50 bg-charcoal-800/95 text-white shadow-modal';
          Icon = AlertCircle;
          iconColor = 'text-cyber-red';
        } else if (toast.type === 'warning') {
          borderClass = 'border-cyber-amber/50 bg-charcoal-800/95 text-white';
          Icon = AlertTriangle;
          iconColor = 'text-cyber-amber';
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border shadow-card transition-all duration-300 transform translate-y-0 backdrop-blur-md ${borderClass}`}
          >
            <Icon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${iconColor}`} />
            <div className="flex-1 text-xs leading-relaxed font-medium">
              {toast.message}
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-charcoal-400 hover:text-white transition p-0.5 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
