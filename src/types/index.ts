export interface User {
  id: string;
  username: string;
  displayName: string;
  avatar?: string;
  netWorth: number;
  cryptoVerified: boolean;
  btcAddress?: string;
}

export interface Post {
  id: string;
  userId: string;
  user: User;
  content: string;
  createdAt: Date;
  likes: number;
  likedBy: string[];
  replies: Post[];
  parentId?: string;
  cryptoVerified: boolean;
}

export interface Poll {
  id: string;
  userId: string;
  user: User;
  question: string;
  options: PollOption[];
  createdAt: Date;
  expiresAt?: Date;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
  voters: string[];
}

export interface PollAnswer {
  pollId: string;
  optionId: string;
  userId: string;
  userNetWorth: number;
}

