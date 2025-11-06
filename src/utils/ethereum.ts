// Ethereum address validation
export function isValidEthereumAddress(address: string): boolean {
  // Basic validation for Ethereum addresses
  // Ethereum addresses are 42 characters long and start with '0x'
  if (!address || typeof address !== 'string') return false;

  const trimmed = address.trim();

  // Check if it starts with 0x and has 40 hex characters after
  return /^0x[a-fA-F0-9]{40}$/.test(trimmed);
}

// Get Ethereum balance for an address
export async function getEthereumBalance(address: string): Promise<number> {
  try {
    // Use Etherscan-like API (you'll need to configure this)
    // For now, this is a placeholder implementation
    // You can use services like Etherscan, Infura, or Alchemy

    // Placeholder: Return 0 for now
    // TODO: Implement actual API call when ready
    console.warn('Ethereum balance fetching not yet implemented');
    return 0;
  } catch (error) {
    console.error('Error fetching Ethereum balance:', error);
    return 0;
  }
}

// Get current Ethereum price in USD
export async function getEthereumPrice(): Promise<number> {
  try {
    // Try CoinGecko API
    const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd', {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    if (data.ethereum && data.ethereum.usd) {
      return data.ethereum.usd;
    }

    // Fallback price
    return 3000; // Default fallback price
  } catch (error) {
    console.error('Error fetching Ethereum price:', error);
    return 3000; // Default fallback price
  }
}

// Calculate net worth from Ethereum balance
export async function calculateNetWorthFromETH(address: string): Promise<number> {
  if (!isValidEthereumAddress(address)) {
    throw new Error('Invalid Ethereum address');
  }

  try {
    const [balance, price] = await Promise.all([
      getEthereumBalance(address),
      getEthereumPrice(),
    ]);

    // Calculate net worth: ETH amount * USD price
    const netWorth = balance * price;

    return netWorth;
  } catch (error) {
    console.error('Error calculating net worth from ETH:', error);
    return 0;
  }
}
