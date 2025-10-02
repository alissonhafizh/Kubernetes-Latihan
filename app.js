const express = require('express');
const prometheus = require('prom-client');
const os = require('os');
const app = express();
const port = 3000;

// Setup Prometheus metrics
const collectDefaultMetrics = prometheus.collectDefaultMetrics;
collectDefaultMetrics();

// Custom metrics
const httpRequestDuration = new prometheus.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code']
});

const httpRequestTotal = new prometheus.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

// Middleware untuk logging dan metrics
app.use((req, res, next) => {
  const start = Date.now();
  const timestamp = new Date().toISOString();

  // Log request
  console.log(`[${timestamp}] ${req.method} ${req.path} - IP: ${req.ip} - User-Agent: ${req.get('User-Agent')}`);

  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route ? req.route.path : req.path;

    httpRequestDuration
      .labels(req.method, route, res.statusCode.toString())
      .observe(duration);

    httpRequestTotal
      .labels(req.method, route, res.statusCode.toString())
      .inc();

    // Log response
    console.log(`[${new Date().toISOString()}] Response: ${res.statusCode} - Duration: ${duration}s`);
  });

  next();
});

// Route utama
app.get('/', (req, res) => {
  res.json({
    message: 'Hello from Kubernetes Demo!',
    podName: os.hostname(),
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime(),
    requestId: Math.floor(Math.random() * 10000)
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    podName: os.hostname(),
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    memoryUsage: process.memoryUsage()
  });
});

// Metrics endpoint untuk Prometheus
app.get('/metrics', (req, res) => {
  res.set('Content-Type', prometheus.register.contentType);
  res.end(prometheus.register.metrics());
});

// CPU intensive route untuk testing autoscaling
app.get('/cpu-load', (req, res) => {
  const start = Date.now();
  console.log(`[${new Date().toISOString()}] CPU load test started by ${req.ip}`);

  // Simulasi CPU load selama 3 detik
  while (Date.now() - start < 3000) {
    Math.random() * Math.random();
  }

  const duration = Date.now() - start;
  console.log(`[${new Date().toISOString()}] CPU load test completed in ${duration}ms`);

  res.json({
    message: 'CPU load test completed',
    podName: os.hostname(),
    duration: duration,
    timestamp: new Date().toISOString()
  });
});

// Error endpoint untuk testing logging
app.get('/error', (req, res) => {
  const errorMessage = `Simulated error from pod ${os.hostname()} at ${new Date().toISOString()}`;
  console.error(`[ERROR] ${errorMessage}`);
  res.status(500).json({
    error: 'Simulated error for testing logging',
    podName: os.hostname(),
    timestamp: new Date().toISOString(),
    details: errorMessage
  });
});

// Info endpoint
app.get('/info', (req, res) => {
  res.json({
    application: 'Kubernetes Demo App',
    version: '1.0.0',
    podName: os.hostname(),
    nodeVersion: process.version,
    platform: process.platform,
    architecture: process.arch,
    memoryUsage: process.memoryUsage(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Visual load balancing demo
app.get('/visual', (req, res) => {
  const podName = os.hostname();
  const colors = ['#3498db', '#e74c3c', '#2ecc71', '#f39c12', '#9b59b6'];
  const colorIndex = Math.abs(podName.split('').reduce((a, b) => a + b.charCodeAt(0), 0)) % colors.length;
  const color = colors[colorIndex];

  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
        <title>Kubernetes Load Balancing Demo</title>
        <meta http-equiv="refresh" content="2">
        <style>
            body {
                font-family: Arial, sans-serif;
                text-align: center;
                background: linear-gradient(135deg, ${color}, ${color}88);
                color: white;
                padding: 50px;
                margin: 0;
            }
            .container {
                background: rgba(0,0,0,0.3);
                padding: 40px;
                border-radius: 15px;
                margin: 20px auto;
                max-width: 800px;
                box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            }
            .pod-name {
                font-size: 2.5em;
                font-weight: bold;
                margin: 20px 0;
                text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            }
            .timestamp { font-size: 1.4em; margin: 20px 0; }
            .info { font-size: 1.1em; margin: 10px 0; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>🚀 Kubernetes Load Balancing Demo</h1>
            <div class="pod-name">Pod: ${podName}</div>
            <div class="timestamp">⏰ Time: ${new Date().toLocaleString()}</div>
            <div class="info">🔄 This page auto-refreshes every 2 seconds</div>
            <div class="info">🎨 Notice how the pod name and background color changes!</div>
            <div class="info">📊 Each color represents a different pod</div>
            <p style="margin-top: 30px;">
                <strong>Load Balancing is working if you see different pod names and colors!</strong>
            </p>
        </div>
    </body>
    </html>
  `);
});

// Start server
app.listen(port, '0.0.0.0', () => {
  console.log(`=== Kubernetes Demo App Started ===`);
  console.log(`Pod Name: ${os.hostname()}`);
  console.log(`Server running on port ${port}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Health check: http://localhost:${port}/health`);
  console.log(`Metrics: http://localhost:${port}/metrics`);
  console.log(`Visual demo: http://localhost:${port}/visual`);
  console.log(`====================================`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('[INFO] SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('[INFO] SIGINT received, shutting down gracefully');
  process.exit(0);
});