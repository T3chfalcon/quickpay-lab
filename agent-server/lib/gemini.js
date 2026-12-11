// Minimal Gemini function-calling loop over REST (Node 22+, global fetch). No SDK needed.

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * Runs the model, executes any tool calls it asks for, feeds results back, repeats.
 * @returns {{ text: string, trace: Array<{tool: string, args: object}> }}
 */
export async function runAgent({
  apiKey, model, systemInstruction, history = [], message, tools, handlers, maxSteps = 5,
}) {
  const contents = [
    ...history.map((h) => ({
      role: h.role === "model" ? "model" : "user",
      parts: [{ text: String(h.text ?? "") }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];
  const trace = [];

  for (let step = 0; step < maxSteps; step++) {
    const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        tools: [{ functionDeclarations: tools }],
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${data.error?.message || "unknown error"}`);

    const candidate = data.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const calls = parts.filter((p) => p.functionCall);

    if (calls.length === 0) {
      const text = parts.map((p) => p.text || "").join("").trim();
      return { text: text || "(empty reply)", trace };
    }

    // Keep the model turn as-is (it can carry thought signatures that Gemini 3 needs back).
    contents.push(candidate.content);

    const responses = [];
    for (const { functionCall } of calls) {
      const { name, args = {} } = functionCall;
      trace.push({ tool: name, args });
      let result;
      try {
        result = handlers[name] ? await handlers[name](args) : { error: `unknown tool ${name}` };
      } catch (err) {
        result = { error: err.message };
      }
      responses.push({ functionResponse: { name, response: { result } } });
    }
    contents.push({ role: "user", parts: responses });
  }

  return { text: "(stopped: too many tool calls)", trace };
}
