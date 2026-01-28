
function calculateScore(analysisResult) {
    // Scoring logic is already embedded in analyzeHeaders for per-subdomain scoring.
    // This function can handle risk classification.
    const { score } = analysisResult;
    let risk = 'Low';

    if (score < 50) {
        risk = 'High';
    } else if (score < 80) {
        risk = 'Medium';
    }

    return { risk, score };
}

module.exports = { calculateScore };
