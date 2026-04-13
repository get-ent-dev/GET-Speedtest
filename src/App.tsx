import React, { useState, useEffect, useRef } from 'react';
import { Activity, Server, Globe, ArrowDown, ArrowUp, Clock, Play, RotateCcw, History as HistoryIcon, Bell, TerminalSquare } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { NetworkInfo, ChartData, TestResult, AlertThresholds, AlertEvent } from './types';
import { Diagnostics } from './components/Diagnostics';
import { History } from './components/History';
import { Alerts } from './components/Alerts';

type TestPhase = 'idle' | 'init' | 'ping' | 'download' | 'upload' | 'finished';
type Tab = 'speedtest' | 'diagnostics' | 'history' | 'alerts';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('speedtest');
  const [phase, setPhase] = useState<TestPhase>('idle');
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  
  const [ping, setPing] = useState<number>(0);
  const [jitter, setJitter] = useState<number>(0);
  const [downloadSpeed, setDownloadSpeed] = useState<number>(0);
  const [uploadSpeed, setUploadSpeed] = useState<number>(0);
  
  const [downloadData, setDownloadData] = useState<ChartData[]>([]);
  const [uploadData, setUploadData] = useState<ChartData[]>([]);
  
  const [progress, setProgress] = useState<number>(0);

  // History & Alerts State
  const [history, setHistory] = useState<TestResult[]>([]);
  const [thresholds, setThresholds] = useState<AlertThresholds>({
    downloadMin: 50,
    uploadMin: 10,
    pingMax: 100,
    jitterMax: 30
  });
  const [alertEvents, setAlertEvents] = useState<AlertEvent[]>([]);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Load saved data
  useEffect(() => {
    const savedHistory = localStorage.getItem('netmetrics_history');
    if (savedHistory) setHistory(JSON.parse(savedHistory));
    
    const savedThresholds = localStorage.getItem('netmetrics_thresholds');
    if (savedThresholds) setThresholds(JSON.parse(savedThresholds));
    
    const savedAlerts = localStorage.getItem('netmetrics_alerts');
    if (savedAlerts) setAlertEvents(JSON.parse(savedAlerts));
  }, []);

  // Save data when updated
  useEffect(() => {
    localStorage.setItem('netmetrics_history', JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem('netmetrics_thresholds', JSON.stringify(thresholds));
  }, [thresholds]);

  useEffect(() => {
    localStorage.setItem('netmetrics_alerts', JSON.stringify(alertEvents));
  }, [alertEvents]);

  const fetchInfo = async () => {
    try {
      const res = await fetch('/api/info');
      const data = await res.json();
      setNetworkInfo(data);
    } catch (e) {
      console.error("Failed to fetch network info", e);
    }
  };

  useEffect(() => {
    fetchInfo();
  }, []);

  const checkAlerts = (result: TestResult) => {
    const newAlerts: AlertEvent[] = [];
    const timestamp = Date.now();

    if (result.download < thresholds.downloadMin) {
      newAlerts.push({ id: `dl-${timestamp}`, timestamp, type: 'download', value: result.download, threshold: thresholds.downloadMin, message: `Download speed (${result.download.toFixed(1)} Mbps) fell below minimum threshold (${thresholds.downloadMin} Mbps)` });
    }
    if (result.upload < thresholds.uploadMin) {
      newAlerts.push({ id: `ul-${timestamp}`, timestamp, type: 'upload', value: result.upload, threshold: thresholds.uploadMin, message: `Upload speed (${result.upload.toFixed(1)} Mbps) fell below minimum threshold (${thresholds.uploadMin} Mbps)` });
    }
    if (result.ping > thresholds.pingMax) {
      newAlerts.push({ id: `pi-${timestamp}`, timestamp, type: 'ping', value: result.ping, threshold: thresholds.pingMax, message: `Ping (${result.ping.toFixed(0)} ms) exceeded maximum threshold (${thresholds.pingMax} ms)` });
    }
    if (result.jitter > thresholds.jitterMax) {
      newAlerts.push({ id: `ji-${timestamp}`, timestamp, type: 'jitter', value: result.jitter, threshold: thresholds.jitterMax, message: `Jitter (${result.jitter.toFixed(0)} ms) exceeded maximum threshold (${thresholds.jitterMax} ms)` });
    }

    if (newAlerts.length > 0) {
      setAlertEvents(prev => [...newAlerts, ...prev].slice(0, 50)); // Keep last 50
      // Optional: Browser notification
      if (Notification.permission === 'granted') {
        new Notification('GET Speedtest Alert', { body: `${newAlerts.length} threshold(s) crossed in latest test.` });
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission();
      }
    }
  };

  const runPingTest = async () => {
    const pings: number[] = [];
    const numPings = 10;
    
    for (let i = 0; i < numPings; i++) {
      const start = performance.now();
      try {
        await fetch(`/api/ping?t=${Date.now()}`, { cache: 'no-store' });
        const end = performance.now();
        pings.push(end - start);
      } catch (e) {
        console.error("Ping failed", e);
      }
      setProgress((i + 1) / numPings * 100);
      await new Promise(r => setTimeout(r, 50));
    }

    let finalPing = 0;
    let finalJitter = 0;

    if (pings.length > 0) {
      finalPing = pings.reduce((a, b) => a + b, 0) / pings.length;
      setPing(finalPing);
      
      if (pings.length > 1) {
        let jitterSum = 0;
        for (let i = 1; i < pings.length; i++) {
          jitterSum += Math.abs(pings[i] - pings[i - 1]);
        }
        finalJitter = jitterSum / (pings.length - 1);
        setJitter(finalJitter);
      }
    }
    return { ping: finalPing, jitter: finalJitter };
  };

  const runDownloadTest = async () => {
    setDownloadData([]);
    abortControllerRef.current = new AbortController();
    const startTime = performance.now();
    const testDuration = 10000;
    let totalBytes = 0;
    const chartPoints: ChartData[] = [];

    try {
      const response = await fetch('/api/download', { 
        signal: abortControllerRef.current.signal,
        cache: 'no-store'
      });
      
      if (!response.body) throw new Error("No response body");
      
      const reader = response.body.getReader();
      let lastReportTime = startTime;
      let bytesSinceLastReport = 0;

      while (true) {
        const { done, value } = await reader.read();
        const now = performance.now();
        
        if (value) {
          totalBytes += value.length;
          bytesSinceLastReport += value.length;
        }

        if (now - lastReportTime > 100) {
          const durationSec = (now - lastReportTime) / 1000;
          const speedBps = (bytesSinceLastReport * 8) / durationSec;
          const speedMbps = speedBps / 1000000;
          
          setDownloadSpeed(speedMbps);
          chartPoints.push({ time: now - startTime, speed: speedMbps });
          setDownloadData([...chartPoints]);
          
          lastReportTime = now;
          bytesSinceLastReport = 0;
        }

        setProgress(Math.min(((now - startTime) / testDuration) * 100, 100));

        if (done || now - startTime > testDuration) {
          reader.cancel();
          abortControllerRef.current.abort();
          break;
        }
      }
    } catch (e: any) {
      if (e.name !== 'AbortError') console.error("Download test failed", e);
    }
    
    const totalDurationSec = (performance.now() - startTime) / 1000;
    const finalSpeedMbps = (totalBytes * 8) / totalDurationSec / 1000000;
    setDownloadSpeed(finalSpeedMbps);
    return finalSpeedMbps;
  };

  const runUploadTest = async () => {
    setUploadData([]);
    abortControllerRef.current = new AbortController();
    const startTime = performance.now();
    const testDuration = 10000;
    const chartPoints: ChartData[] = [];
    
    const chunkSize = 1024 * 1024;
    const buffer = new Uint8Array(chunkSize);
    for(let i=0; i<chunkSize; i++) buffer[i] = Math.random() * 255;
    
    let totalBytes = 0;
    let lastReportTime = startTime;
    let bytesSinceLastReport = 0;

    const uploadLoop = async () => {
      while (performance.now() - startTime < testDuration) {
        if (abortControllerRef.current?.signal.aborted) break;
        
        try {
          await fetch('/api/upload', {
            method: 'POST',
            body: buffer,
            signal: abortControllerRef.current?.signal,
            headers: { 'Content-Type': 'application/octet-stream' }
          });
          
          const now = performance.now();
          totalBytes += chunkSize;
          bytesSinceLastReport += chunkSize;
          
          if (now - lastReportTime > 100) {
            const durationSec = (now - lastReportTime) / 1000;
            const speedBps = (bytesSinceLastReport * 8) / durationSec;
            const speedMbps = speedBps / 1000000;
            
            setUploadSpeed(speedMbps);
            chartPoints.push({ time: now - startTime, speed: speedMbps });
            setUploadData([...chartPoints]);
            
            lastReportTime = now;
            bytesSinceLastReport = 0;
          }
          
          setProgress(Math.min(((now - startTime) / testDuration) * 100, 100));
        } catch (e: any) {
          if (e.name !== 'AbortError') console.error("Upload chunk failed", e);
          break;
        }
      }
    };

    await uploadLoop();
    
    const totalDurationSec = (performance.now() - startTime) / 1000;
    const finalSpeedMbps = (totalBytes * 8) / totalDurationSec / 1000000;
    setUploadSpeed(finalSpeedMbps);
    return finalSpeedMbps;
  };

  const startTest = async () => {
    setPing(0);
    setJitter(0);
    setDownloadSpeed(0);
    setUploadSpeed(0);
    setDownloadData([]);
    setUploadData([]);
    
    setPhase('ping');
    setProgress(0);
    const { ping: fPing, jitter: fJitter } = await runPingTest();
    
    setPhase('download');
    setProgress(0);
    const fDownload = await runDownloadTest();
    
    setPhase('upload');
    setProgress(0);
    const fUpload = await runUploadTest();
    
    setPhase('finished');
    setProgress(100);

    // Save result
    const result: TestResult = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      ping: fPing,
      jitter: fJitter,
      download: fDownload,
      upload: fUpload,
      location: networkInfo?.location || 'Unknown',
      isp: networkInfo?.isp || 'Unknown'
    };
    
    setHistory(prev => [result, ...prev]);
    checkAlerts(result);
  };

  const formatSpeed = (speed: number) => speed.toFixed(1);
  const formatPing = (p: number) => p.toFixed(0);

  return (
    <div className="min-h-screen bg-[#000000] text-gray-300 font-sans selection:bg-white/30">
      {/* Header */}
      <header className="border-b border-white/10 bg-[#050505] p-4 flex flex-col md:flex-row md:items-center justify-between sticky top-0 z-20 gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-white flex items-center justify-center">
            <Activity className="w-5 h-5 text-black" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">GET <span className="text-gray-500">Speedtest</span></h1>
        </div>
        
        {/* Navigation Tabs */}
        <div className="flex bg-[#141414] p-1 rounded-lg border border-white/10 overflow-x-auto">
          <TabButton active={activeTab === 'speedtest'} onClick={() => setActiveTab('speedtest')} icon={<Activity className="w-4 h-4" />} label="Speedtest" />
          <TabButton active={activeTab === 'diagnostics'} onClick={() => setActiveTab('diagnostics')} icon={<TerminalSquare className="w-4 h-4" />} label="Diagnostics" />
          <TabButton active={activeTab === 'history'} onClick={() => setActiveTab('history')} icon={<HistoryIcon className="w-4 h-4" />} label="History" />
          <TabButton active={activeTab === 'alerts'} onClick={() => setActiveTab('alerts')} icon={<Bell className="w-4 h-4" />} label="Alerts" badge={alertEvents.length > 0 ? alertEvents.length : undefined} />
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">
        
        {activeTab === 'speedtest' && (
          <div className="space-y-6 animate-in fade-in duration-500">
            {/* Top Section: Main Gauge & Network Info */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Main Speed Display */}
              <div className="lg:col-span-2 bg-[#0a0a0a] border border-white/20 rounded-2xl p-8 relative overflow-hidden flex flex-col items-center justify-center min-h-[320px]">
                {phase === 'idle' || phase === 'finished' ? (
                  <div className="text-center z-10">
                    <button 
                      onClick={startTest}
                      className="group relative inline-flex items-center justify-center w-32 h-32 rounded-full bg-white text-black hover:bg-gray-200 transition-all duration-300"
                    >
                      {phase === 'idle' ? (
                        <Play className="w-12 h-12 ml-2" />
                      ) : (
                        <RotateCcw className="w-10 h-10" />
                      )}
                    </button>
                    <div className="mt-8 text-sm font-mono tracking-widest text-gray-500 uppercase">
                      {phase === 'idle' ? 'Initiate Diagnostic' : 'Test Complete'}
                    </div>
                  </div>
                ) : (
                  <div className="text-center z-10 w-full">
                    <div className="text-sm font-mono text-white mb-2 uppercase tracking-widest">
                      {phase === 'ping' && 'Measuring Latency'}
                      {phase === 'download' && 'Testing Download'}
                      {phase === 'upload' && 'Testing Upload'}
                    </div>
                    <div className="text-7xl font-bold text-white tracking-tighter tabular-nums">
                      {phase === 'ping' ? formatPing(ping) : 
                       phase === 'download' ? formatSpeed(downloadSpeed) : 
                       formatSpeed(uploadSpeed)}
                      <span className="text-2xl text-gray-500 ml-2 font-normal">
                        {phase === 'ping' ? 'ms' : 'Mbps'}
                      </span>
                    </div>
                    
                    {/* Progress Bar */}
                    <div className="w-full max-w-md mx-auto mt-12 h-1 bg-white/10 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-white transition-all duration-200 ease-out"
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Network Info Panel */}
              <div className="bg-[#0a0a0a] border border-white/20 rounded-2xl p-6 flex flex-col">
                <h3 className="text-xs font-mono text-gray-500 uppercase tracking-widest mb-6 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-white" /> Client Identity
                </h3>
                
                {networkInfo ? (
                  <div className="space-y-6 flex-1">
                    <div>
                      <div className="text-xs text-gray-500 mb-1 font-mono uppercase">Provider</div>
                      <div className="text-white font-medium truncate">{networkInfo.isp}</div>
                      <div className="text-xs text-gray-400 font-mono mt-1">{networkInfo.asn}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500 mb-1 font-mono uppercase">IP Address</div>
                      <div className="text-white font-mono">{networkInfo.ip}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500 mb-1 font-mono uppercase">Location</div>
                      <div className="text-white">{networkInfo.location}</div>
                    </div>
                    <div className="mt-auto pt-6 border-t border-white/10">
                      <div className="text-xs text-gray-500 mb-1 font-mono uppercase">Test Server</div>
                      <div className="text-white font-medium flex items-center gap-2">
                        <Server className="w-4 h-4" /> Optimal Node
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-gray-600 font-mono text-sm animate-pulse">
                    Resolving...
                  </div>
                )}
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <MetricCard 
                icon={<ArrowDown className="w-5 h-5 text-white" />}
                label="Download"
                value={formatSpeed(downloadSpeed)}
                unit="Mbps"
                active={phase === 'download'}
              />
              <MetricCard 
                icon={<ArrowUp className="w-5 h-5 text-white" />}
                label="Upload"
                value={formatSpeed(uploadSpeed)}
                unit="Mbps"
                active={phase === 'upload'}
              />
              <MetricCard 
                icon={<Clock className="w-5 h-5 text-white" />}
                label="Ping"
                value={formatPing(ping)}
                unit="ms"
                active={phase === 'ping'}
              />
              <MetricCard 
                icon={<Activity className="w-5 h-5 text-white" />}
                label="Jitter"
                value={formatPing(jitter)}
                unit="ms"
                active={phase === 'ping'}
              />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <ChartCard 
                title="Download Performance" 
                data={downloadData} 
                color="#ffffff" 
                active={phase === 'download'} 
              />
              <ChartCard 
                title="Upload Performance" 
                data={uploadData} 
                color="#888888" 
                active={phase === 'upload'} 
              />
            </div>
          </div>
        )}

        {activeTab === 'diagnostics' && (
          <div className="animate-in fade-in duration-500">
            <Diagnostics />
          </div>
        )}

        {activeTab === 'history' && (
          <div className="animate-in fade-in duration-500">
            <History results={history} onClear={() => setHistory([])} />
          </div>
        )}

        {activeTab === 'alerts' && (
          <div className="animate-in fade-in duration-500">
            <Alerts 
              thresholds={thresholds} 
              onUpdateThresholds={setThresholds} 
              events={alertEvents} 
              onClearEvents={() => setAlertEvents([])} 
            />
          </div>
        )}

      </main>
    </div>
  );
}

function TabButton({ active, onClick, icon, label, badge }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string, badge?: number }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-mono uppercase tracking-wider transition-colors relative ${
        active ? 'bg-white text-black' : 'text-gray-400 hover:text-white hover:bg-white/5'
      }`}
    >
      {icon}
      {label}
      {badge !== undefined && (
        <span className="absolute top-1 right-1 flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
        </span>
      )}
    </button>
  );
}

function MetricCard({ icon, label, value, unit, active }: { icon: React.ReactNode, label: string, value: string, unit: string, active: boolean }) {
  return (
    <div className={`bg-[#0a0a0a] border rounded-xl p-5 transition-colors duration-300 ${active ? 'border-white bg-[#141414]' : 'border-white/20'}`}>
      <div className="flex items-center gap-3 mb-3">
        <div className="p-2 rounded-lg bg-white/10">
          {icon}
        </div>
        <div className="text-sm font-mono uppercase tracking-wider text-gray-400">{label}</div>
      </div>
      <div className="flex items-baseline gap-1">
        <div className="text-3xl font-bold text-white tabular-nums">{value}</div>
        <div className="text-sm text-gray-500 font-mono">{unit}</div>
      </div>
    </div>
  );
}

function ChartCard({ title, data, color, active }: { title: string, data: ChartData[], color: string, active: boolean }) {
  return (
    <div className={`bg-[#0a0a0a] border rounded-xl p-5 h-64 flex flex-col transition-colors duration-300 ${active ? 'border-white' : 'border-white/20'}`}>
      <h3 className="text-xs font-mono text-gray-500 uppercase tracking-widest mb-4">{title}</h3>
      <div className="flex-1 w-full relative">
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id={`color-${title}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.3}/>
                  <stop offset="95%" stopColor={color} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
              <XAxis dataKey="time" hide />
              <YAxis 
                domain={['auto', 'auto']} 
                tick={{ fill: '#666', fontSize: 10 }} 
                axisLine={false} 
                tickLine={false}
                tickFormatter={(val) => val.toFixed(0)}
              />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333', borderRadius: '4px' }}
                itemStyle={{ color: '#fff' }}
                labelStyle={{ display: 'none' }}
                formatter={(value: number) => [`${value.toFixed(1)} Mbps`, 'Speed']}
              />
              <Area 
                type="monotone" 
                dataKey="speed" 
                stroke={color} 
                strokeWidth={2}
                fillOpacity={1} 
                fill={`url(#color-${title})`} 
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-gray-600 font-mono text-sm">
            Waiting for data...
          </div>
        )}
      </div>
    </div>
  );
}
