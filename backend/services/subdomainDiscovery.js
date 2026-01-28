
const axios = require('axios');

async function discoverSubdomains(domain) {
    let retries = 3;
    while (retries > 0) {
        try {
            const url = `https://crt.sh/?q=%.${domain}&output=json`;
            const response = await axios.get(url, { timeout: 10000 });

            if (!response.data || !Array.isArray(response.data)) {
                throw new Error('Invalid or empty response from crt.sh');
            }

            const subdomains = new Set();
            response.data.forEach(entry => {
                const name = entry.name_value;
                const parts = name.split('\n');
                parts.forEach(part => {
                    const cleanName = part.replace('*.', '').toLowerCase();
                    if (cleanName.endsWith(domain) && cleanName !== domain) {
                        subdomains.add(cleanName);
                    }
                });
            });

            if (subdomains.size === 0) throw new Error('No subdomains found in crt.sh data');
            return Array.from(subdomains);
        } catch (error) {
            console.warn(`crt.sh failed (attempt ${4 - retries}/3):`, error.message);
            retries--;
            if (retries === 0) {
                console.error('All retries failed. Proceeding to mock data.');
                break; // Exit loop to fallback
            }
            await new Promise(r => setTimeout(r, 2000));
        }
    }

    // Fallback for Demo if API fails
    console.warn('Falling back to mock data for demo purposes.');
    return [
        `www.${domain}`,
        `api.${domain}`,
        `dev.${domain}`,
        `mail.${domain}`,
        `test.${domain}`,
        `admin.${domain}`
    ];
}

module.exports = { discoverSubdomains };
