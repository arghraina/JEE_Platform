const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const CACHE_PREFIX = 'jeeAttemptsCache:';
const DETAIL_CACHE_PREFIX = 'jeeAttemptDetailCache:';

export const loginUrl = (provider) => {
  return `${API_URL}/api/auth/${provider}`;
};

// Remove all saved history and individual result caches
const clearAttemptsCache = () => {
  Object.keys(localStorage).forEach((key) => {
    if (
      key.startsWith(CACHE_PREFIX) ||
      key.startsWith(DETAIL_CACHE_PREFIX)
    ) {
      localStorage.removeItem(key);
    }
  });
};

// Remove history and individual result caches for a particular user
const invalidateAttemptsCache = (userId) => {
  if (!userId) return;

  Object.keys(localStorage).forEach((key) => {
    if (
      key === `${CACHE_PREFIX}${userId}` ||
      key.startsWith(`${DETAIL_CACHE_PREFIX}${userId}:`)
    ) {
      localStorage.removeItem(key);
    }
  });
};

export const logout = () => {
  localStorage.removeItem('token');

  sessionStorage.removeItem('jeeLatestResult');
  sessionStorage.removeItem('jeePendingTest');

  clearAttemptsCache();
};

// JWT payload se logged-in user's details read karo.
export const getUser = () => {
  try {
    const token = localStorage.getItem('token');

    if (!token) return null;

    const parts = token.split('.');

    if (parts.length !== 3) return null;

    const base64 = parts[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const padded = base64.padEnd(
      Math.ceil(base64.length / 4) * 4,
      '='
    );

    const bytes = Uint8Array.from(
      atob(padded),
      (character) => character.charCodeAt(0)
    );

    const user = JSON.parse(
      new TextDecoder().decode(bytes)
    );

    if (user.exp && user.exp * 1000 > Date.now()) {
      return user;
    }

    logout();
  } catch (error) {
    console.error('Unable to read login session:', error);
    logout();
  }

  return null;
};

const request = async (path, options = {}) => {
  const token = localStorage.getItem('token');

  const response = await fetch(
    `${API_URL}/api/attempts${path}`,
    {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
        ...(token
          ? { Authorization: `Bearer ${token}` }
          : {})
      }
    }
  );

  if (response.status === 401) {
    logout();
  }

  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }

  return response.json();
};

let pendingSave = Promise.resolve();

export const saveAttempt = (result) => {
  const user = getUser();

  // Sirf question IDs aur selected answers backend ko bhejo.
  const review = (result.review || []).map(
    ({ id, selected, marked }) => ({
      id,
      selected,
      marked
    })
  );

  pendingSave = request('', {
    method: 'POST',
    body: JSON.stringify({
      ...result,
      review
    })
  })
    .then((data) => {
      // Naya attempt successfully save hua toh
      // history aur individual result caches invalidate karo.
      if (data.saved && user?.id) {
        invalidateAttemptsCache(user.id);
      }

      return data;
    })
    .catch((error) => {
      console.error('Result save nahi hua:', error);
    });

  return pendingSave;
};

// ==========================================
// GET ALL ATTEMPTS - HISTORY CACHE
// ==========================================

export const getAttempts = async () => {
  await pendingSave;

  const token = localStorage.getItem('token');
  const user = getUser();

  if (!token || !user?.id) {
    throw new Error('Please login to view test history');
  }

  const cacheKey = `${CACHE_PREFIX}${user.id}`;

  // Check existing cache
  try {
    const cached = localStorage.getItem(cacheKey);

    if (cached) {
      const parsed = JSON.parse(cached);

      // Cache valid only while JWT is valid
      if (
        parsed.expiresAt > Date.now() &&
        parsed.expiresAt === user.exp * 1000 &&
        Array.isArray(parsed.data)
      ) {
        return parsed.data;
      }

      localStorage.removeItem(cacheKey);
    }
  } catch (error) {
    console.error('History cache read failed:', error);
    localStorage.removeItem(cacheKey);
  }

  // Cache MISS: fetch fresh history
  const attempts = await request('');

  // Save history until current JWT expires
  try {
    localStorage.setItem(
      cacheKey,
      JSON.stringify({
        expiresAt: user.exp * 1000,
        data: attempts
      })
    );
  } catch (error) {
    console.error('History cache could not be saved:', error);
  }

  return attempts;
};

// ==========================================
// GET INDIVIDUAL ATTEMPT - DETAIL CACHE
// ==========================================

export const getAttempt = async (mockId) => {
  await pendingSave;

  const token = localStorage.getItem('token');
  const user = getUser();

  if (!token || !user?.id) {
    throw new Error('Please login to view test history');
  }

  const cacheKey = `${DETAIL_CACHE_PREFIX}${user.id}:${mockId}`;

  // Check existing individual result cache
  try {
    const cached = localStorage.getItem(cacheKey);

    if (cached) {
      const parsed = JSON.parse(cached);

      // Cache valid only while JWT is valid
      if (
        parsed.expiresAt > Date.now() &&
        parsed.expiresAt === user.exp * 1000 &&
        parsed.data
      ) {
        return parsed.data;
      }

      localStorage.removeItem(cacheKey);
    }
  } catch (error) {
    console.error('Attempt detail cache read failed:', error);
    localStorage.removeItem(cacheKey);
  }

  // Cache MISS: fetch individual result from backend
  const attempt = await request(`/${mockId}`);

  // Save individual result until JWT expires
  try {
    localStorage.setItem(
      cacheKey,
      JSON.stringify({
        expiresAt: user.exp * 1000,
        data: attempt
      })
    );
  } catch (error) {
    console.error('Attempt detail cache could not be saved:', error);
  }

  return attempt;
};