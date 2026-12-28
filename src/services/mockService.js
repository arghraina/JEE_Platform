const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const getMockQuestions = async (mockId) => {
  const response = await fetch(`${API_URL}/api/mocks/${mockId}`);

  const data = await response.json();
  return data;
};