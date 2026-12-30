const MAX_MESSAGES = 40;

const chatMemory = new Map();
const ragMemory = new Map();

function memoryKey(user) {
  return user?.id || user?.email;
}

function getHistory(memory, user) {
  return memory.get(memoryKey(user))?.slice() ?? [];
}

function saveTurn(memory, user, humanMessage, aiMessage) {
  const history = getHistory(memory, user);
  history.push(humanMessage, aiMessage);
  memory.set(memoryKey(user), history.slice(-MAX_MESSAGES));
}

function clearHistory(memory, user) {
  memory.delete(memoryKey(user));
}

module.exports = { chatMemory, ragMemory, getHistory, saveTurn, clearHistory };
