
import React, { useState } from 'react';
import ResultsDashboard from './components/ResultsDashboard';
import './index.css';

function App() {
  const [domain, setDomain] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [statusText, setStatusText] = useState('');
  const [progress, setProgress] = useState(0);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!domain) return;

    setLoading(true);
    setError(null);
    // Initialize results structure for incremental updates
    setResults({
      totalSubdomains: 0,
      liveSubdomains: 0,
      averageScore: 0,
      results: []
    });
    setStatusText('Initiating connection...');
    setProgress(0);

    // Use EventSource for real-time streaming
    // Vite proxy handles /api to localhost:5000 in dev
    const eventSource = new EventSource(`/api/stream-analyze?domain=${domain}`);

    let processedCount = 0;
    let liveCount = 0;
    let totalScore = 0;
    let accumulatedResults = [];

    eventSource.onopen = () => {
      console.log("SSE Connection Opened");
      setStatusText("Connected to server...");
    };

    eventSource.onmessage = (event) => {
      const message = JSON.parse(event.data);
      console.log("SSE Message:", message);

      if (message.type === 'status') {
        setStatusText(message.text);
      }
      else if (message.type === 'discovery') {
        const count = message.count;
        setResults(prev => ({ ...prev, totalSubdomains: count }));
        setStatusText(`Found ${count} subdomains. Analyzing...`);
        if (count === 0) setProgress(100);
      }
      else if (message.type === 'result') {
        const result = message.data;
        accumulatedResults.push(result);
        liveCount++;
        totalScore += result.score;

        // Update results incrementally
        setResults(prev => ({
          ...prev,
          liveSubdomains: liveCount,
          averageScore: Math.round(totalScore / liveCount),
          results: [...accumulatedResults]
        }));
      }
      else if (message.type === 'progress') {
        processedCount = message.processed;
        const pct = message.total > 0 ? Math.round((processedCount / message.total) * 100) : 0;
        setProgress(pct);
        setStatusText(`Analyzing targets... ${processedCount}/${message.total}`);
      }
      else if (message.type === 'done') {
        setStatusText('Scan completed.');
        setLoading(false);
        eventSource.close();
        setProgress(100);
      }
      else if (message.type === 'error') {
        setError(message.message);
        setLoading(false);
        eventSource.close();
      }
    };

    eventSource.onerror = (err) => {
      console.error("EventSource failed:", err);
      // Only trigger error if not closed normally (readyState 2 = CLOSED)
      if (eventSource.readyState !== 2) {
        setError('Connection lost. Please try again.');
        setLoading(false);
        eventSource.close();
      }
    };
  };

  return (
    <div className="app-container">
      <header>
        <h1>WebShield Analyzer <span style={{ fontSize: '0.5em', verticalAlign: 'super' }}>BETA</span></h1>
        <p>Passive Subdomain Enumeration & Header Security Analysis</p>
      </header>

      <main>
        <form onSubmit={handleAnalyze} style={{ marginBottom: '2rem' }}>
          <input
            type="text"
            placeholder="Enter domain (e.g., example.com)"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
          />
          <button type="submit" disabled={loading}>
            {loading ? 'Scanning...' : 'Analyze Target'}
          </button>
        </form>

        {loading && (
          <div className="loading-container">
            <div className="progress-container">
              <div className="progress-bar" style={{ width: `${progress}%` }}></div>
            </div>
            <p className="typing-effect blink-text">_ {statusText} ({progress}%)</p>
          </div>
        )}

        {error && (
          <div className="card" style={{ borderColor: 'var(--danger-color)' }}>
            <h3 style={{ color: 'var(--danger-color)' }}>ERROR</h3>
            <p>{error}</p>
          </div>
        )}

        {results && <ResultsDashboard data={results} />}
      </main>
    </div>
  );
}

export default App;
