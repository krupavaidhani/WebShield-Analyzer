
const express = require('express');
const cors = require('cors');
const { discoverSubdomains } = require('./services/subdomainDiscovery');
const { checkLiveSubdomains } = require('./services/liveCheck');
const { analyzeHeaders } = require('./services/headerAnalysis');
const { calculateScore } = require('./services/scoring');

const app = express();
const PORT = process.env.PORT || 5000;

const path = require('path');

app.use(cors());
app.use(express.json());

// Serve static files from the React frontend app
app.use(express.static(path.join(__dirname, '../frontend/dist')));

app.get('/api/analyze', async (req, res) => {
    const { domain } = req.query;

    if (!domain) {
        return res.status(400).json({ error: 'Domain is required' });
    }

    try {
        console.log(`Starting analysis for: ${domain}`);

        // 1. Passive Subdomain Discovery
        console.log('Discovering subdomains...');
        let subdomains = await discoverSubdomains(domain);
        console.log(`Found ${subdomains.length} subdomains.`);

        // 2. Liveness Check
        console.log('Checking live subdomains...');
        const liveSubdomains = await checkLiveSubdomains(subdomains);
        console.log(`${liveSubdomains.length} subdomains are live.`);

        // 3. Header Analysis & Scoring
        console.log('Analyzing headers...');
        const results = [];

        for (const sub of liveSubdomains) {
            const analysis = await analyzeHeaders(sub);
            const scoreData = calculateScore(analysis);
            results.push({
                subdomain: sub,
                ...analysis,
                ...scoreData
            });
        }

        const totalScore = results.length > 0
            ? Math.round(results.reduce((acc, curr) => acc + curr.score, 0) / results.length)
            : 0;

        res.json({
            domain,
            totalSubdomains: subdomains.length,
            liveSubdomains: liveSubdomains.length,
            averageScore: totalScore,
            results
        });

    } catch (error) {
        console.error('Analysis failed:', error);
        res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
});

app.get('/api/stream-analyze', async (req, res) => {
    const { domain } = req.query;

    if (!domain) {
        return res.status(400).json({ error: 'Domain is required' });
    }

    // Set headers for SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    if (res.flushHeaders) res.flushHeaders();

    try {
        console.log(`Starting streaming analysis for: ${domain}`);
        res.write(`data: ${JSON.stringify({ type: 'status', text: 'Connected. Discovering subdomains...' })}\n\n`);
        if (res.flush) res.flush();

        // 1. Discovery
        const subdomains = await discoverSubdomains(domain);
        console.log(`Discovered ${subdomains.length} subdomains via streaming.`);
        res.write(`data: ${JSON.stringify({ type: 'discovery', count: subdomains.length })}\n\n`);

        if (subdomains.length === 0) {
            res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
            return res.end();
        }

        // 2 & 3. Pipeline: Live Check -> Analyze -> Stream
        let processedCount = 0;
        const { isSubdomainLive } = require('./services/liveCheck');

        // Process with limited concurrency (e.g. 5 parallel checks)
        const limit = 5;
        for (let i = 0; i < subdomains.length; i += limit) {
            const batch = subdomains.slice(i, i + limit);

            await Promise.all(batch.map(async (sub) => {
                try {
                    // Skip strict DNS check. Let HTTP analysis decide if it's reachable.
                    // This avoids false negatives from DNS blocks/timeouts.
                    const analysis = await analyzeHeaders(sub);

                    // Only send if we actually got *some* result (score > 0 OR headers found)
                    // Or send everything? Let's send everything so user sees we tried.
                    const scoreData = calculateScore(analysis);
                    const result = {
                        subdomain: sub,
                        ...analysis,
                        ...scoreData
                    };
                    res.write(`data: ${JSON.stringify({ type: 'result', data: result })}\n\n`);

                } catch (err) {
                    console.error(`Error processing ${sub}:`, err);
                } finally {
                    processedCount++;
                    res.write(`data: ${JSON.stringify({ type: 'progress', processed: processedCount, total: subdomains.length })}\n\n`);
                }
            }));
        }

        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();

    } catch (error) {
        console.error('Streaming failed:', error);
        res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
        res.end();
    }
});

// Anything that doesn't match the above routes, send back index.html
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
