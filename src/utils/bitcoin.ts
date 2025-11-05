// Bitcoin address validation
export function isValidBitcoinAddress(address: string): boolean {
  // Basic validation for Bitcoin addresses
  // Legacy addresses (P2PKH) start with '1'
  // SegWit addresses (P2SH) start with '3'
  // Bech32 addresses (native SegWit) start with 'bc1'
  if (!address || typeof address !== 'string') return false;
  
  const trimmed = address.trim();
  
  // Check length (legacy addresses are 26-35 chars, bech32 can be longer)
  if (trimmed.length < 26 || trimmed.length > 62) return false;
  
  // Check format
  if (trimmed.startsWith('1') || trimmed.startsWith('3')) {
    // Legacy or SegWit
    return /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(trimmed);
  } else if (trimmed.startsWith('bc1')) {
    // Bech32 (native SegWit)
    return /^bc1[a-z0-9]{39,59}$/.test(trimmed);
  }
  
  return false;
}

// Get Bitcoin balance for an address
export async function getBitcoinBalance(address: string): Promise<number> {
  try {
    // Use blockstream.info API (free, no API key required)
    const response = await fetch(`https://blockstream.info/api/address/${address}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    
    // Calculate balance from chain_stats (confirmed balance)
    // funded_txo_sum = total BTC received (in satoshis)
    // spent_txo_sum = total BTC sent (in satoshis)
    const funded = data.chain_stats?.funded_txo_sum || 0;
    const spent = data.chain_stats?.spent_txo_sum || 0;
    const balanceSatoshis = funded - spent;
    
    // Return balance in BTC (convert from satoshis)
    return balanceSatoshis / 100000000;
  } catch (error) {
    console.error('Error fetching Bitcoin balance:', error);
    // Return 0 if API fails
    return 0;
  }
}

// Get current Bitcoin price in USD
export async function getBitcoinPrice(): Promise<number> {
  try {
    // Try CoinGecko API first (more reliable)
    const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd', {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    if (data.bitcoin && data.bitcoin.usd) {
      return data.bitcoin.usd;
    }
    
    // Fallback to CoinDesk API
    const coinDeskResponse = await fetch('https://api.coindesk.com/v1/bpi/currentprice/USD.json');
    const coinDeskData = await coinDeskResponse.json();
    return parseFloat(coinDeskData.bpi.USD.rate.replace(/,/g, ''));
  } catch (error) {
    console.error('Error fetching Bitcoin price:', error);
    // Return a default price if API fails (you can update this to a more recent value)
    return 50000; // Default fallback price
  }
}

// Calculate net worth from Bitcoin balance
export async function calculateNetWorthFromBTC(address: string): Promise<number> {
  if (!isValidBitcoinAddress(address)) {
    throw new Error('Invalid Bitcoin address');
  }
  
  try {
    const [balance, price] = await Promise.all([
      getBitcoinBalance(address),
      getBitcoinPrice(),
    ]);
    
    // Balance is already in BTC (converted from satoshis in getBitcoinBalance)
    // Calculate net worth: BTC amount * USD price
    const netWorth = balance * price;
    
    return netWorth;
  } catch (error) {
    console.error('Error calculating net worth from BTC:', error);
    // Return 0 if calculation fails
    return 0;
  }
}

