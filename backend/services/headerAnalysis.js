
const axios = require('axios');

async function analyzeHeaders(subdomain) {
    const protocols = ['https://', 'http://'];
    let finalUrl = '';
    let headers = {};
    let status = 'Offline'; // Default if fail

    for (const protocol of protocols) {
        try {
            const url = `${protocol}${subdomain}`;
            const response = await axios.head(url, {
                timeout: 5000,
                validateStatus: false // Accept any status code
            });
            headers = response.headers;
            status = 'Live';
            finalUrl = url;
            break; // Stop if successful
        } catch (error) {
            // Try next protocol
        }
    }

    if (status === 'Offline') {
        // Return attempted URL so UI doesn't show "No URL"
        return {
            url: `http://${subdomain}`,
            headers: {},
            missingHeaders: [],
            recommendations: ['Target is offline or unreachable.'],
            score: 0
        };
    }

    const missingHeaders = [];
    const recommendations = [];
    let score = 100;

    // Define security headers to check
    const securityHeaders = [
        { name: 'strict-transport-security', weight: 20, rec: 'Enable HSTS to force HTTPS.' },
        { name: 'content-security-policy', weight: 25, rec: 'Implement CSP to mitigate XSS.' },
        { name: 'x-frame-options', weight: 15, rec: 'Set X-Frame-Options to DENY or SAMEORIGIN.' },
        { name: 'x-content-type-options', weight: 10, rec: 'Set to nosniff to prevent MIME sniffing.' },
        { name: 'referrer-policy', weight: 10, rec: 'Set a restrictive Referrer-Policy.' },
        { name: 'permissions-policy', weight: 10, rec: 'Control browser features with Permissions-Policy.' }
    ];

    // Check presence
    securityHeaders.forEach(sh => {
        // Headers are lowercase in axios response
        if (!headers[sh.name]) {
            missingHeaders.push(sh.name);
            recommendations.push(sh.rec);
            score -= sh.weight;
        }
    });

    // Check for information leakage
    const infoLeakHeaders = ['server', 'x-powered-by'];
    infoLeakHeaders.forEach(h => {
        if (headers[h]) {
            score -= 5;
            recommendations.push(`Remove/obscure '${h}' header to hide server details.`);
        }
    });

    score = Math.max(0, score);

    return {
        url: finalUrl,
        headers,
        missingHeaders,
        recommendations,
        score
    };
}

module.exports = { analyzeHeaders };
