export const config = {
  api: {
    bodyParser: {
      sizeLimit: "10mb",
    },
  },
};

function extractJSON(text) {
  try { return JSON.parse(text.trim()); } catch (_) {}
  try { return JSON.parse(text.replace(/```json\s*/gi, "").replace(/```\s*/gi, "").trim()); } catch (_) {}
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try { return JSON.parse(text.slice(start, end + 1)); } catch (_) {}
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { image, mimeType, selections } = req.body;

  if (!image || !mimeType || !selections) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  if (!process.env.GOOGLE_API_KEY) {
    return res.status(500).json({ error: "GOOGLE_API_KEY not configured on server" });
  }

  const prompt = `You are an expert men's hairstylist at Cave Men's Salon, a premium grooming brand in India.
Analyze this man's photo carefully. Look at his face shape, forehead width, jawline, and any visible hair.

Known hair profile provided by barber:
- Length: ${selections.length || "unknown"}
- Texture: ${selections.texture || "unknown"}
- Density: ${selections.density || "unknown"}
- Style preference: ${selections.style || "not specified"}

Return ONLY the following JSON — no explanation before or after, no markdown, no backticks.
Fill every field. Do not add or remove any keys.

{"face":{"shape":"","forehead":"","jawline":"","confidence":""},"hair":{"length":"","texture":"","density":"","current_style":""},"recommendations":[{"name":"","match":0,"why":"","description":"","tags":["","",""],"length_needed":"","product":"","maintenance":"","barber_instruction":""},{"name":"","match":0,"why":"","description":"","tags":["","",""],"length_needed":"","product":"","maintenance":"","barber_instruction":""},{"name":"","match":0,"why":"","description":"","tags":["","",""],"length_needed":"","product":"","maintenance":"","barber_instruction":""}],"pro_tip":"","avoid":""}

Rules:
- face.shape: one of Oval / Round / Square / Oblong / Diamond / Heart / Triangle
- face.forehead: one of Wide / Narrow / Average
- face.jawline: one of Strong / Soft / Angular
- face.confidence: High or Medium
- recommendations: exactly 3, ordered by match score highest first
- match: integer 0-100
- why: exactly 2 sentences explaining why this suits their face shape
- barber_instruction: the exact words a client should say to any barber`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GOOGLE_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: image,
                  },
                },
                {
                  text: prompt,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 1500,
          },
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const errMsg = data?.error?.message || `Gemini API error ${response.status}`;
      console.error("Gemini error:", errMsg);
      return res.status(500).json({ error: errMsg });
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    if (!rawText) {
      return res.status(422).json({ error: "Gemini returned an empty response" });
    }

    const parsed = extractJSON(rawText);

    if (!parsed) {
      console.error("Failed to parse Gemini response:", rawText.slice(0, 500));
      return res.status(422).json({
        error: "Could not parse AI response",
        raw: rawText.slice(0, 300),
      });
    }

    return res.status(200).json(parsed);
  } catch (err) {
    console.error("Error calling Gemini:", err);
    return res.status(500).json({ error: err.message || "Failed to call AI service" });
  }
}
