
import React, { useState } from 'react';

function ResultsDashboard({ data }) {
    const { totalSubdomains, liveSubdomains, averageScore, results } = data;

    const getRiskColor = (score) => {
        if (score < 50) return 'score-high'; // Red
        if (score < 80) return 'score-med';  // Orange
        return 'score-low';  // Green
    };

    const getRiskLabel = (score) => {
        if (score < 50) return 'HIGH RISK';
        if (score < 80) return 'MEDIUM RISK';
        return 'LOW RISK';
    };

    return (
        <div className="results-area">
            <div className="stats-grid">
                <div className={`stat-box ${getRiskColor(averageScore)}`}>
                    <h3>Security Score</h3>
                    <div className="stat-value">{averageScore}/100</div>
                    <div>{getRiskLabel(averageScore)}</div>
                </div>
                <div className="stat-box">
                    <h3>Total Discovered</h3>
                    <div className="stat-value">{totalSubdomains}</div>
                    <div>Subdomains</div>
                </div>
                <div className="stat-box">
                    <h3>Live Targets</h3>
                    <div className="stat-value">{liveSubdomains}</div>
                    <div>Responsive</div>
                </div>
            </div>

            <h2>Detailed Analysis</h2>
            <div className="card">
                {results.length === 0 ? (
                    <p>No live subdomains found or analyzed.</p>
                ) : (
                    results.map((item, index) => (
                        <SubdomainItem key={index} item={item} />
                    ))
                )}
            </div>
        </div>
    );
}

function SubdomainItem({ item }) {
    const [expanded, setExpanded] = useState(false);

    const riskClass = item.score < 50 ? 'bg-red' : item.score < 80 ? 'bg-orange' : 'bg-green';

    return (
        <div className="subdomain-item">
            <div className="subdomain-header" onClick={() => setExpanded(!expanded)}>
                <div>
                    <strong>{item.subdomain}</strong>
                    <span style={{ marginLeft: '10px', fontSize: '0.8rem', color: '#666' }}>
                        [{item.url || 'No URL'}]
                    </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span className={`risk-badge ${riskClass}`}>Score: {item.score}</span>
                    <span>{expanded ? '▼' : '▶'}</span>
                </div>
            </div>

            {expanded && (
                <div className="details-panel">
                    {item.missingHeaders.length > 0 ? (
                        <>
                            <p style={{ color: '#aaa', borderBottom: '1px solid #333', paddingBottom: '5px' }}>Missing Security Headers:</p>
                            <ul style={{ listStyle: 'none', padding: 0 }}>
                                {item.missingHeaders.map((header, i) => (
                                    <li key={i} className="missing-header">
                                        ⚠ {header}
                                        {item.recommendations && item.recommendations[i] && (
                                            <span style={{ color: '#666', fontSize: '0.8em', display: 'block', paddingLeft: '1.2em' }}>
                                                ⤷ {item.recommendations[i]}
                                            </span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </>
                    ) : item.score === 0 ? (
                        <p style={{ color: 'var(--danger-color)' }}>❌ Target is offline or headers could not be retrieved.</p>
                    ) : (
                        <p style={{ color: 'var(--success-color)' }}>✔ All checked security headers are present!</p>
                    )}
                </div>
            )}
        </div>
    );
}

export default ResultsDashboard;
