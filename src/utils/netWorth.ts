// Net worth prestige levels
export const PRESTIGE_LEVELS = [0, 100, 1000, 10000, 100000, 1000000, 10000000, 100000000, 1000000000] as const;

export type PrestigeLevel = typeof PRESTIGE_LEVELS[number];

export function getPrestigeLevel(netWorth: number): PrestigeLevel {
  if (netWorth >= 1000000000) return 1000000000;
  if (netWorth >= 100000000) return 100000000;
  if (netWorth >= 10000000) return 10000000;
  if (netWorth >= 1000000) return 1000000;
  if (netWorth >= 100000) return 100000;
  if (netWorth >= 10000) return 10000;
  if (netWorth >= 1000) return 1000;
  if (netWorth >= 100) return 100;
  return 0;
}

export function getNetWorthTier(netWorth: number): string {
  if (netWorth >= 1000000000) return 'Billionaire';
  if (netWorth >= 100000000) return 'Centi-Millionaire';
  if (netWorth >= 10000000) return 'Deca-Millionaire';
  if (netWorth >= 1000000) return 'Millionaire';
  if (netWorth >= 100000) return 'Affluent';
  if (netWorth >= 10000) return 'Rising';
  if (netWorth >= 1000) return 'Building';
  if (netWorth >= 100) return 'Starter';
  return 'Newcomer';
}

export function formatNetWorth(amount: number): string {
  // Always show full dollar amount with commas for maximum impact
  return `$${Math.floor(amount).toLocaleString('en-US')}`;
}

export function getNetWorthStyle(amount: number, isDark: boolean = true): {
  color: string;
  fontSize?: number;
  fontWeight?: 'normal' | 'bold' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900';
} {
  const level = getPrestigeLevel(amount);

  // Use darker, more saturated colors in light mode for better readability
  if (!isDark) {
    switch (level) {
      case 1000000000:
        return { color: '#4B0082', fontSize: 18, fontWeight: 'bold' }; // Indigo for billionaire
      case 100000000:
        return { color: '#8B0000', fontSize: 17, fontWeight: 'bold' }; // Dark red
      case 10000000:
        return { color: '#FF1493', fontSize: 17, fontWeight: 'bold' }; // Deep pink
      case 1000000:
        return { color: '#B8860B', fontSize: 16, fontWeight: 'bold' }; // Darker gold
      case 100000:
        return { color: '#696969', fontSize: 15, fontWeight: 'bold' }; // Darker silver
      case 10000:
        return { color: '#8B4513', fontSize: 15, fontWeight: '600' }; // Darker bronze
      case 1000:
        return { color: '#2E7D32', fontSize: 14, fontWeight: '600' }; // Darker green
      case 100:
        return { color: '#1565C0', fontSize: 14, fontWeight: '500' }; // Darker blue
      default:
        return { color: '#00875A', fontSize: 14, fontWeight: '500' }; // Darker default green
    }
  }

  switch (level) {
    case 1000000000:
      return { color: '#9D4EDD', fontSize: 18, fontWeight: 'bold' }; // Purple for billionaire
    case 100000000:
      return { color: '#FF006E', fontSize: 17, fontWeight: 'bold' }; // Bright red
    case 10000000:
      return { color: '#FF69B4', fontSize: 17, fontWeight: 'bold' }; // Hot pink
    case 1000000:
      return { color: '#FFD700', fontSize: 16, fontWeight: 'bold' }; // Gold
    case 100000:
      return { color: '#C0C0C0', fontSize: 15, fontWeight: 'bold' }; // Silver
    case 10000:
      return { color: '#CD7F32', fontSize: 15, fontWeight: '600' }; // Bronze
    case 1000:
      return { color: '#4CAF50', fontSize: 14, fontWeight: '600' }; // Green
    case 100:
      return { color: '#2196F3', fontSize: 14, fontWeight: '500' }; // Blue
    default:
      return { color: '#00ba7c', fontSize: 14, fontWeight: '500' }; // Default green
  }
}

