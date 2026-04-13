import React, { useState } from 'react';
import { Terminal, Search, Activity, Globe } from 'lucide-react';

export function Diagnostics() {
  const [host, setHost] = useState('8.8.8.8');
  const [domain, setDomain] = useState('google.com');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);

  const runPing = async () => {
    setLoading(true);
    setOutput('Running ping...');
    try {
      const res = await fetch(`/api/diag/ping?host=${encodeURIComponent(host)}`);
      const data = await res.json();
      setOutput(data.output || data.error || 'Unknown error');
    } catch (e: any) {
      setOutput(e.message);
    }
    setLoading(false);
  };

  const runPortScan = async () => {
    setLoading(true);
    setOutput('Running port scan on common ports (this may take a moment)...');
    try {
      const res = await fetch(`/api/diag/portscan?host=${encodeURIComponent(host)}`);
      const data = await res.json();
      setOutput(data.output || data.error || 'Unknown error');
    } catch (e: any) {
      setOutput(e.message);
    }
    setLoading(false);
  };

  const runDNS = async () => {
    setLoading(true);
    setOutput(`Resolving ${domain}...`);
    try {
      const res = await fetch(`/api/diag/dns?domain=${encodeURIComponent(domain)}`);
      const data = await res.json();
      if (data.error) {
        setOutput(`Error: ${data.error}`);
      } else {
        setOutput(`Domain: ${data.domain}\nResolved in: ${data.timeMs.toFixed(2)}ms\n\nAddresses:\n${data.addresses.join('\n')}`);
      }
    } catch (e: any) {
      setOutput(e.message);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Ping & Port Scan */}
        <div className="bg-[#141414] border border-white/10 rounded-xl p-6">
          <h3 className="text-sm font-mono text-white uppercase tracking-widest mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4" /> ICMP & Port Diagnostics
          </h3>
          <div className="flex gap-2 mb-4">
            <input 
              type="text" 
              value={host}
              onChange={(e) => setHost(e.target.value)}
              className="flex-1 bg-[#0a0a0a] border border-white/10 rounded px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-white/30"
              placeholder="IP or Hostname"
            />
          </div>
          <div className="flex gap-2">
            <button 
              onClick={runPing}
              disabled={loading}
              className="flex-1 bg-white text-black hover:bg-gray-200 disabled:opacity-50 font-mono text-xs uppercase tracking-wider py-2 rounded transition-colors"
            >
              Ping
            </button>
            <button 
              onClick={runPortScan}
              disabled={loading}
              className="flex-1 bg-transparent border border-white/20 text-white hover:bg-white/5 disabled:opacity-50 font-mono text-xs uppercase tracking-wider py-2 rounded transition-colors"
            >
              Port Scan
            </button>
          </div>
        </div>

        {/* DNS Lookup */}
        <div className="bg-[#141414] border border-white/10 rounded-xl p-6">
          <h3 className="text-sm font-mono text-white uppercase tracking-widest mb-4 flex items-center gap-2">
            <Globe className="w-4 h-4" /> DNS Resolution
          </h3>
          <div className="flex gap-2 mb-4">
            <input 
              type="text" 
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="flex-1 bg-[#0a0a0a] border border-white/10 rounded px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-white/30"
              placeholder="Domain Name"
            />
          </div>
          <button 
            onClick={runDNS}
            disabled={loading}
            className="w-full bg-white text-black hover:bg-gray-200 disabled:opacity-50 font-mono text-xs uppercase tracking-wider py-2 rounded transition-colors flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" /> Lookup
          </button>
        </div>
      </div>

      {/* Terminal Output */}
      <div className="bg-[#0a0a0a] border border-white/10 rounded-xl overflow-hidden">
        <div className="bg-[#141414] border-b border-white/10 px-4 py-2 flex items-center gap-2">
          <Terminal className="w-4 h-4 text-gray-500" />
          <span className="text-xs font-mono text-gray-500 uppercase tracking-widest">Terminal Output</span>
        </div>
        <div className="p-4 h-96 overflow-y-auto">
          <pre className="font-mono text-sm text-gray-300 whitespace-pre-wrap">
            {output || 'Ready.'}
          </pre>
        </div>
      </div>
    </div>
  );
}
