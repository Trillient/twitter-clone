const API_URL = 'http://localhost:3000';

async function runTests() {
  console.log('🚀 Starting Stackd API Tests...');
  let token = '';
  let userId = '';
  let postId = '';

  // Helper for requests
  const request = async (endpoint, options = {}) => {
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...options.headers,
    };
    
    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers,
      });
      
      const text = await res.text();
      try {
        return { status: res.status, data: JSON.parse(text) };
      } catch (e) {
        return { status: res.status, data: text };
      }
    } catch (e) {
      console.error(`❌ Connection failed to ${endpoint}:`, e.message);
      return null;
    }
  };

  // 1. Health Check
  console.log('\n1️⃣ Testing Health Check...');
  const health = await request('/health');
  if (health && health.status === 200) {
    console.log('✅ Health check passed');
  } else {
    console.error('❌ Health check failed', health);
    // If health check fails, we can't proceed
    process.exit(1);
  }

  // 2. Signup
  console.log('\n2️⃣ Testing Signup...');
  const username = `testuser_${Date.now()}`;
  const password = 'password123';
  const signup = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      username,
      password,
      displayName: 'Test User'
    })
  });

  if (signup && signup.status === 201) {
    console.log('✅ Signup passed');
    token = signup.data.token;
    userId = signup.data.user.id;
  } else {
    console.error('❌ Signup failed', signup);
  }

  // 3. Login (verify it works, though we have token)
  console.log('\n3️⃣ Testing Login...');
  const login = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      username,
      password
    })
  });

  if (login && login.status === 200) {
    console.log('✅ Login passed');
    // Update token just to be sure
    token = login.data.token;
  } else {
    console.error('❌ Login failed', login);
  }

  // 4. Get Profile
  console.log('\n4️⃣ Testing Get Profile...');
  const profile = await request('/api/auth/me');
  if (profile && profile.status === 200 && profile.data.user.username === username) {
    console.log('✅ Get Profile passed');
  } else {
    console.error('❌ Get Profile failed', profile);
  }

  // 5. Create Post
  console.log('\n5️⃣ Testing Create Post...');
  const createPost = await request('/api/posts', {
    method: 'POST',
    body: JSON.stringify({
      id: `post_${Date.now()}`,
      userId,
      content: 'Hello World from Test Suite! #stackd',
    })
  });

  if (createPost && createPost.status === 201) {
    console.log('✅ Create Post passed');
  } else {
    console.error('❌ Create Post failed', createPost);
  }

  // 6. Get Feed (to find the post we just created)
  console.log('\n6️⃣ Testing Get Feed...');
  const feed = await request('/api/posts');
  if (feed && feed.status === 200 && Array.isArray(feed.data)) {
    const myPost = feed.data.find(p => p.user.username === username);
    if (myPost) {
      console.log('✅ Get Feed passed (found our post)');
      postId = myPost.id;
    } else {
      console.warn('⚠️ Get Feed passed but could not find our recent post');
    }
  } else {
    console.error('❌ Get Feed failed', feed);
  }

  // 7. Like Post
  if (postId) {
    console.log('\n7️⃣ Testing Like Post...');
    const like = await request(`/api/posts/${postId}/like`, {
      method: 'POST',
      body: JSON.stringify({ userId })
    });

    if (like && like.status === 200) {
      console.log('✅ Like Post passed');
    } else {
      console.error('❌ Like Post failed', like);
    }
  }

  console.log('\n🏁 Tests Completed');
}

runTests().catch(console.error);

