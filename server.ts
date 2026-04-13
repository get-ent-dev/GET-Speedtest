import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import crypto from "crypto";
import { exec } from "child_process";
import dns from "dns";
import { promisify } from "util";
import net from "net";

const resolveDns = promisify(dns.resolve);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // API routes FIRST

  // 1. IP Info Endpoint
  app.get("/api/info", async (req, res) => {
    try {
      // Get client IP
      let ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      if (Array.isArray(ip)) ip = ip[0];
      if (ip === '::1' || ip === '127.0.0.1' || ip === '::ffff:127.0.0.1') {
        // For local testing, use a public IP or fetch from an external service
        const response = await fetch('https://api.ipify.org?format=json');
        const data = await response.json();
        ip = data.ip;
      } else if (typeof ip === 'string' && ip.includes(',')) {
        ip = ip.split(',')[0].trim();
      }

      // Fetch geo info
      const geoResponse = await fetch(`http://ip-api.com/json/${ip}`);
      const geoData = await geoResponse.json();

      res.json({
        ip: ip,
        isp: geoData.isp || 'Unknown ISP',
        location: `${geoData.city}, ${geoData.country}`,
        asn: geoData.as || 'Unknown ASN',
        lat: geoData.lat,
        lon: geoData.lon
      });
    } catch (error) {
      console.error("Error fetching IP info:", error);
      res.status(500).json({ error: "Failed to fetch IP info" });
    }
  });

  // 2. Ping Endpoint
  app.get("/api/ping", (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.send("pong");
  });

  // 3. Download Endpoint (Streams random data)
  app.get("/api/download", (req, res) => {
    res.set({
      'Content-Type': 'application/octet-stream',
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
      'X-Accel-Buffering': 'no',
      'Access-Control-Allow-Origin': '*'
    });

    const chunkSize = 64 * 1024; // 64KB chunks
    const buffer = crypto.randomBytes(chunkSize);
    let isClosed = false;

    req.on('close', () => {
      isClosed = true;
      res.end();
    });

    req.on('error', () => {
      isClosed = true;
      res.end();
    });

    const sendChunk = () => {
      if (isClosed) return;
      let canWrite = true;
      while (canWrite && !isClosed) {
        canWrite = res.write(buffer);
      }
      if (!isClosed) {
        res.once('drain', sendChunk);
      }
    };

    sendChunk();
  });

  // 4. Upload Endpoint (Accepts data and discards it)
  app.post("/api/upload", (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    let bytesReceived = 0;
    
    req.on('data', (chunk) => {
      bytesReceived += chunk.length;
    });

    req.on('end', () => {
      res.json({ success: true, bytesReceived });
    });
    
    req.on('error', (err) => {
      console.error("Upload error:", err);
      res.status(500).json({ error: "Upload failed" });
    });
  });

  // 5. Diagnostics: Ping
  app.get("/api/diag/ping", (req, res) => {
    const host = req.query.host as string || '8.8.8.8';
    if (!/^[a-zA-Z0-9.-]+$/.test(host)) {
      return res.status(400).json({ error: "Invalid host" });
    }
    exec(`ping -c 4 ${host}`, (error, stdout, stderr) => {
      if (error) {
        res.status(500).json({ error: stderr || error.message, stdout });
      } else {
        res.json({ output: stdout });
      }
    });
  });

  // 6. Diagnostics: Port Scan (Replaces Mocked Traceroute)
  app.get("/api/diag/portscan", async (req, res) => {
    const host = req.query.host as string || '8.8.8.8';
    if (!/^[a-zA-Z0-9.-]+$/.test(host)) {
      return res.status(400).json({ error: "Invalid host" });
    }
    
    const commonPorts = [21, 22, 23, 25, 53, 80, 110, 143, 443, 465, 587, 993, 995, 3306, 3389, 5432, 8080];
    
    const scanPort = (port: number): Promise<string> => {
      return new Promise((resolve) => {
        const socket = new net.Socket();
        socket.setTimeout(1500);
        
        socket.on('connect', () => {
          socket.destroy();
          resolve(`Port ${port.toString().padEnd(5)} : OPEN`);
        });
        
        socket.on('timeout', () => {
          socket.destroy();
          resolve(`Port ${port.toString().padEnd(5)} : FILTERED/TIMEOUT`);
        });
        
        socket.on('error', () => {
          socket.destroy();
          resolve(`Port ${port.toString().padEnd(5)} : CLOSED`);
        });
        
        socket.connect(port, host);
      });
    };

    try {
      const scanResults = await Promise.all(commonPorts.map(scanPort));
      res.json({ output: `Port Scan Results for ${host}:\n\n${scanResults.join('\n')}` });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // 7. Diagnostics: DNS
  app.get("/api/diag/dns", async (req, res) => {
    const domain = req.query.domain as string || 'google.com';
    try {
      const start = performance.now();
      const addresses = await resolveDns(domain);
      const end = performance.now();
      res.json({
        domain,
        addresses,
        timeMs: end - start
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
