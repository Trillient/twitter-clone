export interface User {
  id: string;
  username: string;
  displayName: string;
  avatar?: string;
  netWorth: number;
  cryptoVerified: boolean;
  btcAddress?: string;
  ethAddress?: string;
  location?: string;
  bankRegion?: string; // For Euro/USD bank selection
  age?: number;
  gender?: string;
  usernameFinalized?: boolean;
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
  replyCount?: number;
  parentId?: string;
  cryptoVerified: boolean;
  imageUrl?: string;
  repostedBy?: {
    id: string;
    username: string;
    displayName: string;
  };
  repostedByUsers?: Array<{
    id: string;
    username: string;
    displayName: string;
  }>;
  repostCount?: number;
  originalPostId?: string;
  mentionedUsers?: string[];
  isRepost?: boolean;
  repostedAt?: Date;
  viewCount?: number;
  upvotes?: number;
  downvotes?: number;
  upvotedBy?: string[];
  downvotedBy?: string[];
  averageUpvoteNetWorth?: number;
  averageDownvoteNetWorth?: number;
}

export interface Poll {
  id: string;
  userId: string;
  user: User;
  question: string;
  options: PollOption[];
  createdAt: Date;
  expiresAt?: Date;
  replyCount?: number;
  replies?: Post[];
  upvotes?: number;
  downvotes?: number;
  upvotedBy?: string[];
  downvotedBy?: string[];
  averageUpvoteNetWorth?: number;
  averageDownvoteNetWorth?: number;
  viewCount?: number;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
  voters: string[];
  averageNetWorth?: number;
}

export interface PollAnswer {
  pollId: string;
  optionId: string;
  userId: string;
  userNetWorth: number;
}

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  createdAt: Date;
  seen: boolean;
  sender: User;
  reactions?: string[];
  imageUrl?: string;
}

export interface Conversation {
  userId: string;
  user: User;
  lastMessage: string;
  lastMessageImageUrl?: string | null;
  lastMessageSenderId?: string | null;
  lastMessageTime: Date;
  unreadCount: number;
}
