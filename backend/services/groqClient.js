const { ChatGroq } = require("@langchain/groq");

function createChatModel() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw Object.assign(new Error("The AI service is not configured."), { statusCode: 503 });
  }

  return new ChatGroq({
    model: "openai/gpt-oss-20b",
    temperature: 0.3,
    reasoningEffort: "low",
    apiKey,
    timeout: 30000,
  });
}

async function createCompletion(messages) {
  try {
    const response = await createChatModel().invoke(messages);
    const reply = typeof response.content === "string"
      ? response.content.trim()
      : Array.isArray(response.content)
        ? response.content.map(part => typeof part === "string" ? part : part?.text || "").join("").trim()
        : "";
    if (!reply) {
      throw Object.assign(new Error("The AI service returned an empty response."), { statusCode: 502 });
    }
    return reply;
  } catch (error) {
    if (error.statusCode) throw error;
    if (error.status === 429) {
      throw Object.assign(new Error("The AI service is busy. Please try again shortly."), { statusCode: 503 });
    }
    if (error.name === "AbortError" || error.code === "ETIMEDOUT") {
      throw Object.assign(new Error("The AI service timed out."), { statusCode: 504 });
    }
    console.error("Groq request failed:", error);
    throw Object.assign(new Error("The AI service is temporarily unavailable."), { statusCode: 502 });
  }
}

module.exports = { createChatModel, createCompletion };
