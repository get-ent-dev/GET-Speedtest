import React, { useState, useMemo } from 'react';
import { TestResult } from '../types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Calendar, MapPin, Download, Trash2, Filter } from 'lucide-react';

interface HistoryProps {
  results: TestResult[];
  onClear: () => void;
}

export function History({ results, onClear }: HistoryProps) {
  const [filterLocation, setFilterLocation] = useState<string>('all');

  const locations = useMemo(() => {
    const locs = new Set(results.map(r => r.location));
    return Array.from(locs);
  }, [results]);

  const filteredResults = useMemo(() => {
    let res = [...results];
    if (filterLocation !== 'all') {
      res = res.filter(r => r.location === filterLocation);
    }
    return res.sort((a, b) => b.timestamp - a.timestamp);
  }, [results, filterLocation]);

  const chartData = useMemo(() => {
    return [...filteredResults].sort((a, b) => a.timestamp - b.timestamp).map(r => ({
      date: new Date(r.timestamp).toLocaleDateString(),
      download: r.download,
      upload: r.upload,
      ping: r.ping
    }));
  }, [filteredResults]);

  const exportCSV = () => {
    const headers = ['Date', 'Ping (ms)', 'Jitter (ms)', 'Download (Mbps)', 'Upload (Mbps)', 'Location', 'ISP'];
    const rows = filteredResults.map(r => [
      new Date(r.timestamp).toLocaleString(),
      r.ping.toFixed(1),
      r.jitter.toFixed(1),
      r.download.toFixed(1),
      r.upload.toFixed(1),
      `"${r.location}"`,
      `"${r.isp}"`
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'speedtest-history.csv';
    a.click();
  };

  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-gray-500 font-mono text-sm border border-white/10 rounded-xl bg-[#141414]">
        No historical data available.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Chart */}
      <div className="bg-[#141414] border border-white/10 rounded-xl p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-sm font-mono text-white uppercase tracking-widest">Performance Trends</h3>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-500" />
            <select 
              value={filterLocation}
              onChange={(e) => setFilterLocation(e.target.value)}
              className="bg-[#0a0a0a] border border-white/10 rounded px-2 py-1 text-xs text-white font-mono focus:outline-none"
            >
              <option value="all">All Locations</option>
              {locations.map(loc => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
              <XAxis dataKey="date" stroke="#666" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#666" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333', borderRadius: '4px' }}
                itemStyle={{ color: '#fff' }}
              />
              <Line type="monotone" dataKey="download" stroke="#ffffff" strokeWidth={2} dot={false} name="Download" />
              <Line type="monotone" dataKey="upload" stroke="#888888" strokeWidth={2} dot={false} name="Upload" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#141414] border border-white/10 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-white/10 flex justify-between items-center">
          <h3 className="text-sm font-mono text-white uppercase tracking-widest">Test Logs</h3>
          <div className="flex gap-2">
            <button onClick={exportCSV} className="p-2 hover:bg-white/10 rounded text-gray-400 hover:text-white transition-colors" title="Export CSV">
              <Download className="w-4 h-4" />
            </button>
            <button onClick={onClear} className="p-2 hover:bg-red-500/20 rounded text-gray-400 hover:text-red-400 transition-colors" title="Clear History">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs font-mono text-gray-500 uppercase bg-[#0a0a0a] border-b border-white/10">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Ping</th>
                <th className="px-4 py-3">Down</th>
                <th className="px-4 py-3">Up</th>
                <th className="px-4 py-3">Network</th>
              </tr>
            </thead>
            <tbody>
              {filteredResults.map((result) => (
                <tr key={result.id} className="border-b border-white/5 hover:bg-white/5 transition-colors font-mono">
                  <td className="px-4 py-3 text-gray-300">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3 h-3 text-gray-500" />
                      {new Date(result.timestamp).toLocaleString()}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-300">{result.ping.toFixed(0)} ms</td>
                  <td className="px-4 py-3 text-white font-medium">{result.download.toFixed(1)}</td>
                  <td className="px-4 py-3 text-gray-400">{result.upload.toFixed(1)}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {result.isp} - {result.location}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
