const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const loginUrl = (provider) => {
  return `${API_URL}/api/auth/${provider}`;
};

export const logout = () => {
  localStorage.removeItem('token');
  sessionStorage.removeItem('jeeLatestResult');
  sessionStorage.removeItem('jeePendingTest');
};

// JWT payload se logged-in user ki details read karo.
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
  }).catch((error) => {
    console.error('Result save nahi hua:', error);
  });

  return pendingSave;
};

export const getAttempts = async () => {
  await pendingSave;
  return request('');
};

export const getAttempt = async (mockId) => {
  await pendingSave;
  return request(`/${mockId}`);
};