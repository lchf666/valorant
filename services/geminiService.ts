import { GoogleGenAI } from "@google/genai";
import { SkinAnalysisResult } from "../types";

const SYSTEM_INSTRUCTION = `
You are a Lead Audio Researcher for "Valorant" (Riot Games).
Your task is to conduct a "Subjective Sound Quality Evaluation" for specific weapon skins.

Analysis Framework:
1.  **Web Search**: Identify the skin's sound design inspiration (e.g., "Prime" uses laser/synth, "Reaver" uses dark magic/bell sounds).
2.  **Acoustic Deconstruction**: Identify specific sound layers (e.g., "Kick drum layer", "Glass texture", "Sci-fi chirp").
3.  **Subjective Evaluation (The Core Task)**: Analyze the sound based on three phases:
    *   **Attack (起音)**: The initial impact (Punchy, Sharp, Dull, Clicky?).
    *   **Sustain/Body (主体)**: The tonal character (Metallic, Organic, Synthetic?).
    *   **Release/Tail (尾音)**: The spatial decay (Dry, Reverb-heavy, Echoing?).

Output Format:
Return ONLY a valid JSON object.
{
  "skinName": "string",
  "elements": [
    { "name": "Sound Layer", "frequency": "Frequency Range (e.g., Low, High)", "description": "Short technical description" }
  ],
  "subjectiveFeel": "Provide a professional subjective evaluation paragraph in Chinese. Discuss the Attack (打击感), Body (音色), and Spatial (空间感) characteristics.",
}
`;

export const analyzeSkinSound = async (skinName: string): Promise<SkinAnalysisResult> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is missing");
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    // We use the googleSearch tool to get real-time info.
    // We handle JSON parsing manually because tools + JSON mime type can be unstable.
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Perform a subjective audio analysis for the Valorant skin: "${skinName}". Use Chinese for the response.`,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        tools: [{ googleSearch: {} }],
      }
    });

    let content = response.text || "";

    // Robust JSON Extraction Regex
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
        content = jsonMatch[0];
    }

    // Clean potential markdown leftovers
    content = content.replace(/```json/g, '').replace(/```/g, '').trim();

    let json;
    try {
        json = JSON.parse(content);
    } catch (parseError) {
        console.error("JSON Parse Error:", parseError, "Content:", content);
        throw new Error("Failed to parse AI response");
    }

    // Extract Sources from Grounding Metadata
    const sources: { title: string; uri: string }[] = [];
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    
    if (groundingChunks) {
      groundingChunks.forEach((chunk: any) => {
        if (chunk.web) {
          sources.push({
            title: chunk.web.title || "Web Source",
            uri: chunk.web.uri || "#"
          });
        }
      });
    }

    // Deduplicate sources
    const uniqueSources = Array.from(new Map(sources.map(s => [s.uri, s])).values());

    return {
      skinName: json.skinName || skinName,
      elements: json.elements || [],
      subjectiveFeel: json.subjectiveFeel || "暂无详细描述",
      sources: uniqueSources.length > 0 ? uniqueSources : [{ title: "Valorant Wiki / Community", uri: "https://valorant.fandom.com/" }]
    };

  } catch (error) {
    console.error("Analysis Error:", error);
    throw error;
  }
};