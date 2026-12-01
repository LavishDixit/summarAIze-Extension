// Model and limits are fixed here, so clients cannot change them
const MODEL = "openai/gpt-oss-120b";
const MAX_INPUT_CHARS = 20000;

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS"
    };

    const json = (obj, status) =>
      new Response(JSON.stringify(obj), {
        status,
        headers: { ...cors, "Content-Type": "application/json" }
      });

    // Handle browser preflight requests
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    if (request.method !== "POST") {
      return json({ error: { message: "Method not allowed" } }, 405);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: { message: "Invalid JSON" } }, 400);
    }

    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (!messages.length || JSON.stringify(messages).length > MAX_INPUT_CHARS) {
      return json({ error: { message: "Request too large or empty" } }, 413);
    }

    // Only `messages` comes from the client. Everything else is set here.
    const groqResponse = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: MODEL,
          messages,
          stream: true,
          temperature: 0.4,
          max_tokens: 2048,
          reasoning_effort: "low"
        })
      }
    );

    // Pass the stream straight through, keeping Groq's real status code
    return new Response(groqResponse.body, {
      status: groqResponse.status,
      headers: {
        ...cors,
        "Content-Type": groqResponse.headers.get("Content-Type") || "text/event-stream"
      }
    });
  }
}