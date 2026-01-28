
const dns = require('dns').promises;

async function isSubdomainLive(subdomain) {
    try {
        // Create a timeout promise
        const timeout = new Promise((_, reject) => {
            setTimeout(() => reject(new Error('DNS Timeout')), 2000);
        });

        // Race between DNS resolve and timeout
        await Promise.race([
            dns.resolve(subdomain),
            timeout
        ]);
        return true;
    } catch (err) {
        return false;
    }
}

async function checkLiveSubdomains(subdomains) {
    const liveSubdomains = [];
    const limit = 10; // Concurrency limit

    // Process in batches to avoid overwhelming DNS resolver
    for (let i = 0; i < subdomains.length; i += limit) {
        const batch = subdomains.slice(i, i + limit);
        const results = await Promise.all(
            batch.map(async (sub) => {
                const live = await isSubdomainLive(sub);
                return live ? sub : null;
            })
        );
        liveSubdomains.push(...results.filter(s => s !== null));
    }
    return liveSubdomains;
}

module.exports = { checkLiveSubdomains, isSubdomainLive };
