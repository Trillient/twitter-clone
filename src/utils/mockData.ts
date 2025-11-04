import { User, Post, Poll } from '../types';

export const mockUsers: User[] = [
  {
    id: '1',
    username: 'cryptoking',
    displayName: 'Crypto King',
    netWorth: 2500000,
    cryptoVerified: true,
    btcAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
  },
  {
    id: '2',
    username: 'techmogul',
    displayName: 'Tech Mogul',
    netWorth: 1500000,
    cryptoVerified: true,
    btcAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
  },
  {
    id: '3',
    username: 'investor',
    displayName: 'Smart Investor',
    netWorth: 850000,
    cryptoVerified: false,
  },
  {
    id: '4',
    username: 'wealthbuilder',
    displayName: 'Wealth Builder',
    netWorth: 450000,
    cryptoVerified: false,
  },
  {
    id: '5',
    username: 'financialguru',
    displayName: 'Financial Guru',
    netWorth: 320000,
    cryptoVerified: true,
    btcAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
  },
];

export const mockCurrentUser: User = {
  id: 'current',
  username: 'you',
  displayName: 'You',
  netWorth: 125000,
  cryptoVerified: false,
};

export const mockPosts: Post[] = [
  {
    id: '1',
    userId: '1',
    user: mockUsers[0],
    content: 'Just reached a new milestone! 🚀 The crypto market is looking bullish.',
    createdAt: new Date(Date.now() - 3600000),
    likes: 42,
    likedBy: [],
    replies: [],
    cryptoVerified: true,
  },
  {
    id: '2',
    userId: '2',
    user: mockUsers[1],
    content: 'Building the future of tech, one line of code at a time.',
    createdAt: new Date(Date.now() - 7200000),
    likes: 28,
    likedBy: [],
    replies: [
      {
        id: '2-1',
        userId: '3',
        user: mockUsers[2],
        content: 'Love the work you\'re doing!',
        createdAt: new Date(Date.now() - 7000000),
        likes: 5,
        likedBy: [],
        replies: [],
        parentId: '2',
        cryptoVerified: false,
      },
    ],
    cryptoVerified: true,
  },
  {
    id: '3',
    userId: '3',
    user: mockUsers[2],
    content: 'Diversification is key to long-term wealth building.',
    createdAt: new Date(Date.now() - 10800000),
    likes: 15,
    likedBy: [],
    replies: [],
    cryptoVerified: false,
  },
];

export const mockPolls: Poll[] = [
  {
    id: '1',
    userId: '1',
    user: mockUsers[0],
    question: 'Where will Bitcoin be by end of 2024?',
    options: [
      {
        id: 'opt1',
        text: 'Above $100K',
        votes: 15,
        voters: ['1', '2', '3'],
      },
      {
        id: 'opt2',
        text: 'Between $50K-$100K',
        votes: 8,
        voters: ['4', '5'],
      },
      {
        id: 'opt3',
        text: 'Below $50K',
        votes: 2,
        voters: [],
      },
    ],
    createdAt: new Date(Date.now() - 86400000),
  },
  {
    id: '2',
    userId: '2',
    user: mockUsers[1],
    question: 'Best investment strategy for 2024?',
    options: [
      {
        id: 'opt1',
        text: 'Tech stocks',
        votes: 12,
        voters: ['1', '2'],
      },
      {
        id: 'opt2',
        text: 'Cryptocurrency',
        votes: 10,
        voters: ['3', '4'],
      },
      {
        id: 'opt3',
        text: 'Real estate',
        votes: 5,
        voters: ['5'],
      },
    ],
    createdAt: new Date(Date.now() - 172800000),
  },
];

