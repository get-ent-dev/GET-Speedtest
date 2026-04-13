import React, { useState } from 'react';
import { AlertThresholds, AlertEvent } from '../types';
import { Bell, Settings, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface AlertsProps {
  thresholds: AlertThresholds;
  onUpdateThresholds: (t: AlertThresholds) => void;
  events: AlertEvent[];
  onClearEvents: () => void;
}

export function Alerts({ thresholds, onUpdateThresholds, events, onClearEvents }: AlertsProps) {
  const [localThresholds, setLocalThresholds] = useState<AlertThresholds>(thresholds);

  const handleSave = () => {
    onUpdateThresholds(localThresholds);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Settings */}
      <div className="lg:col-span-1 space-y-6">
        <div className="bg-[#141414] border border-white/10 rounded-xl p-6">
          <h3 className="text-sm font-mono text-white uppercase tracking-widest mb-6 flex items-center gap-2">
            <Settings className="w-4 h-4" /> Thresholds
          </h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-gray-500 mb-1">Min Download (Mbps)</label>
              <input 
                type="number" 
                value={localThresholds.downloadMin}
                onChange={e => setLocalThresholds({...localThresholds, downloadMin: Number(e.target.value)})}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-white/30"
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-gray-500 mb-1">Min Upload (Mbps)</label>
              <input 
                type="number" 
                value={localThresholds.uploadMin}
                onChange={e => setLocalThresholds({...localThresholds, uploadMin: Number(e.target.value)})}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-white/30"
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-gray-500 mb-1">Max Ping (ms)</label>
              <input 
                type="number" 
                value={localThresholds.pingMax}
                onChange={e => setLocalThresholds({...localThresholds, pingMax: Number(e.target.value)})}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-white/30"
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-gray-500 mb-1">Max Jitter (ms)</label>
              <input 
                type="number" 
                value={localThresholds.jitterMax}
                onChange={e => setLocalThresholds({...localThresholds, jitterMax: Number(e.target.value)})}
                className="w-full bg-[#0a0a0a] border border-white/10 rounded px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-white/30"
              />
            </div>
            
            <button 
              onClick={handleSave}
              className="w-full bg-white text-black hover:bg-gray-200 font-mono text-xs uppercase tracking-wider py-2 rounded transition-colors mt-4"
            >
              Save Thresholds
            </button>
          </div>
        </div>
      </div>

      {/* Events Log */}
      <div className="lg:col-span-2">
        <div className="bg-[#141414] border border-white/10 rounded-xl overflow-hidden h-full flex flex-col">
          <div className="p-4 border-b border-white/10 flex justify-between items-center">
            <h3 className="text-sm font-mono text-white uppercase tracking-widest flex items-center gap-2">
              <Bell className="w-4 h-4" /> Alert Log
            </h3>
            {events.length > 0 && (
              <button 
                onClick={onClearEvents}
                className="text-xs font-mono text-gray-500 hover:text-white transition-colors"
              >
                CLEAR LOG
              </button>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {events.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-gray-500 font-mono text-sm">
                <CheckCircle2 className="w-8 h-8 mb-2 opacity-50" />
                No alerts triggered. Network is stable.
              </div>
            ) : (
              events.sort((a, b) => b.timestamp - a.timestamp).map(event => (
                <div key={event.id} className="bg-[#0a0a0a] border border-red-500/20 rounded-lg p-3 flex gap-3 items-start">
                  <div className="mt-0.5">
                    <AlertTriangle className="w-4 h-4 text-red-400" />
                  </div>
                  <div>
                    <div className="text-sm text-white font-medium">{event.message}</div>
                    <div className="text-xs text-gray-500 font-mono mt-1">
                      {new Date(event.timestamp).toLocaleString()} • Value: {event.value.toFixed(1)} (Threshold: {event.threshold})
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
