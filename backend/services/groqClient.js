const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "openai/gpt-oss-20b";

async function createCompletion(messages) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw Object.assign(new Error("The AI service is not configured."), { statusCode: 503 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages,
        temperature: 0.3,
        reasoning_effort: "low",
      }),
      signal: controller.signal,
    });

    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const groqMessage = body?.error?.message ?? body?.message;
      const message = typeof groqMessage === "string" && groqMessage.trim()
        ? groqMessage
        : `Groq API request failed with status ${response.status}.`;
      throw Object.assign(new Error(message), {
        statusCode: response.status === 429 ? 503 : 502,
      });
    }

    const choice = body?.choices?.[0];
    const content = typeof choice?.message?.content === "string" ? choice.message.content.trim() : "";
    const reasoning = typeof choice?.message?.reasoning === "string" ? choice.message.reasoning.trim() : "";
    const reply = content || reasoning || "";
    if (!reply) {
      throw Object.assign(new Error("The AI service returned an empty response."), { statusCode: 502 });
    }
    return reply;
  } catch (error) {
    if (error.statusCode) throw error;
    if (error.name === "AbortError") {
      throw Object.assign(new Error("The AI service timed out."), { statusCode: 504 });
    }
    throw Object.assign(new Error("The AI service is temporarily unavailable."), { statusCode: 502 });
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { createCompletion };
