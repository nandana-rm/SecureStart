import React from 'react';
import { AlertCircle, X } from 'lucide-react';

export default function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;

  return (
    <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 mb-4 flex items-start justify-between">
      <div className="flex items-center space-x-3">
        <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
        <p className="text-sm font-medium text-rose-800">{message}</p>
      </div>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="text-rose-400 hover:text-rose-600 p-1 rounded-md transition"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
