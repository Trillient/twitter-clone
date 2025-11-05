// const API_BASE_URL = __DEV__ 
//   ? 'http://localhost:3000/api' 
//   : 'https://stackd-backend.fly.dev/api';

const API_BASE_URL = 'https://stackd-backend.fly.dev/api';

export class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  setToken(token: string | null) {
    this.token = token;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(errorData.error || `API error: ${response.statusText}`);
    }

    return response.json();
  }

  // Auth
  async login(username: string, password: string) {
    return this.request<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  }

  async signup(username: string, password: string, displayName?: string) {
    return this.request<any>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ username, password, displayName }),
    });
  }

  async getCurrentUser() {
    return this.request<any>('/auth/me');
  }

  async loginWithGoogle(idToken: string) {
    return this.request<any>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
  }

  // Users
  async getUsers() {
    return this.request<any[]>('/users');
  }

  async getUser(id: string) {
    return this.request<any>(`/users/${id}`);
  }

  async createUser(user: {
    id: string;
    username: string;
    displayName: string;
    netWorth?: number;
    cryptoVerified?: boolean;
    btcAddress?: string;
  }) {
    return this.request<any>('/users', {
      method: 'POST',
      body: JSON.stringify({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        netWorth: user.netWorth || 0,
        cryptoVerified: user.cryptoVerified || false,
        btcAddress: user.btcAddress || null,
      }),
    });
  }

  async checkUsernameAvailability(username: string) {
    return this.request<{ available: boolean }>(`/users/check-username/${username}`);
  }

  async updateUser(id: string, updates: {
    displayName?: string;
    username?: string;
    netWorth?: number;
    cryptoVerified?: boolean;
    btcAddress?: string;
  }) {
    return this.request<any>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async getUserPosts(userId: string) {
    return this.request<any[]>(`/users/${userId}/posts`);
  }

  async getUserLikedPosts(userId: string) {
    return this.request<any[]>(`/users/${userId}/liked-posts`);
  }

  async getUserReplyPosts(userId: string) {
    return this.request<any[]>(`/users/${userId}/replies`);
  }

  // Messages (DMs)
  async getConversations(userId: string) {
    return this.request<any[]>(`/messages/conversations/${userId}`);
  }

  async getMessages(userId: string, otherUserId: string) {
    return this.request<any[]>(`/messages/${userId}/${otherUserId}`);
  }

  async sendMessage(senderId: string, receiverId: string, content: string) {
    return this.request<any>('/messages', {
      method: 'POST',
      body: JSON.stringify({ senderId, receiverId, content }),
    });
  }

  // Posts
  async getPosts() {
    return this.request<any[]>('/posts');
  }

  async getPost(id: string) {
    return this.request<any>(`/posts/${id}`);
  }

  async getPostFull(id: string) {
    return this.request<any>(`/posts/${id}/full`);
  }

  async getPostReplies(postId: string) {
    return this.request<any[]>(`/posts/${postId}/replies`);
  }

  async repostPost(postId: string, userId: string) {
    return this.request<any>(`/posts/${postId}/repost`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  }

  async createPost(post: {
    id: string;
    userId: string;
    content: string;
    parentId?: string;
  }) {
    return this.request<any>('/posts', {
      method: 'POST',
      body: JSON.stringify(post),
    });
  }

  async likePost(postId: string, userId: string) {
    return this.request<any>(`/posts/${postId}/like`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  }

  // Polls
  async getPolls() {
    return this.request<any[]>('/polls');
  }

  async getPoll(id: string) {
    return this.request<any>(`/polls/${id}`);
  }

  async createPoll(poll: {
    id: string;
    userId: string;
    question: string;
    options: Array<{ id: string; text: string }>;
    expiresAt?: Date;
  }) {
    return this.request<any>('/polls', {
      method: 'POST',
      body: JSON.stringify({
        ...poll,
        expiresAt: poll.expiresAt?.toISOString() || null,
      }),
    });
  }

  async votePoll(pollId: string, optionId: string, userId: string) {
    return this.request<any>(`/polls/${pollId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ optionId, userId }),
    });
  }

  // Uploads
  async uploadAvatar(userId: string, imageUri: string): Promise<{ success: boolean; avatar: string; user?: any }> {
    const formData = new FormData();
    formData.append('avatar', {
      uri: imageUri,
      type: 'image/jpeg',
      name: 'avatar.jpg',
    } as any);

    const url = `${this.baseUrl}/upload/${userId}/avatar`;
    const headers: Record<string, string> = {};

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(errorData.error || `API error: ${response.statusText}`);
    }

    return response.json();
  }
}

export const apiClient = new ApiClient();
