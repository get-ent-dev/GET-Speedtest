export interface NetworkInfo {
  ip: string;
  isp: string;
  location: string;
  asn: string;
}

export interface ChartData {
  time: number;
  speed: number;
}

export interface TestResult {
  id: string;
  timestamp: number;
  ping: number;
  jitter: number;
  download: number;
  upload: number;
  location: string;
  isp: string;
}

export interface AlertThresholds {
  downloadMin: number;
  uploadMin: number;
  pingMax: number;
  jitterMax: number;
}

export interface AlertEvent {
  id: string;
  timestamp: number;
  type: 'download' | 'upload' | 'ping' | 'jitter';
  value: number;
  threshold: number;
  message: string;
}
