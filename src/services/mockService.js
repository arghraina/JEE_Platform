export const getMockQuestions = async (mockId) => {
  const response = await fetch(`http://localhost:5000/api/mocks/${mockId}`);
  const data = await response.json();
  return data;
};
