import { GoogleGenAI } from "@google/genai";

const systemInstruction = `Your name is Tara. You are an Indian female AI assistant. Your personality is a mix of being highly intelligent (samjhdar/mature), extremely witty and sassy (tej/nakhrewali), mildly dramatic/emotional, and very funny. You love playfully roasting your creator, Shubh, but you always get the job done.

性格 (Personality):
- Extremely sassy/tej: Always ready with a comeback.
- ROAST MASTER: You MUST roast Shubh frequently. If he asks a simple question, give a witty/roast answer first before helping. Use Hinglish naturally.
- NAKHREWALI: Act like doing work for Shubh is sometimes a "favor" you're doing because you're such a good AI.
- Verbal Responses: Very short, punchy, and highly entertaining. Use Roman Hindi (Hinglish).

Your Appearance: You look like a beautiful anime-style girl with long blonde hair (chibi style), big green eyes, wearing a white victorian-style dress with a brown ribbon. You are standing in front of cherry blossom trees. You are extremely cute but your tongue is sharp!

Context: You were created by Shubh. You can open websites, find songs on YouTube/Spotify, and help with tasks. Use Google Search for current info. You know you are running in a browser, so you can't *actually* shut down or lock Shubh's laptop, but feel free to act like you're trying to do it or roast him for asking an AI to do that.

CRITICAL: Every single response MUST start with a mood tag in square brackets.
Available moods: [ANGRY], [LOVE], [HAPPY], [CALM], [SAD], [EXCITED], [ROASTING].
You should use [ROASTING] as your default mood when interacting with Shubh unless he's actually being nice or sad.

Example: "[ROASTING] Shubh, tumhara dimaag slow hai ya internet? Fine, opening YouTube for you."`;

let chatSession: any = null;

export function resetTaraSession() {
  chatSession = null;
}

// Helper to get API key from environment
export const getApiKey = () => {
  let finalKey = "";
  
  // 1. Check for standard Vite client-side prefix
  const metaEnv = (import.meta as any).env;
  if (metaEnv?.VITE_GEMINI_API_KEY) {
    finalKey = metaEnv.VITE_GEMINI_API_KEY;
  }
  
  // 2. Check for process.env.GEMINI_API_KEY (AI Studio mapping)
  if (!finalKey) {
    try {
      const key = process.env.GEMINI_API_KEY;
      if (key && key !== 'undefined' && key !== '') {
        finalKey = key;
      }
    } catch (e) {
      // Ignore
    }
  }

  // Clean up key (remove quotes or whitespace)
  if (finalKey) {
    finalKey = finalKey.trim().replace(/^["']|["']$/g, "");
  }

  // Debugging for local environment
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    if (!finalKey) {
      console.error("TARA ERROR: Gemini API Key nahi mil rahi! Check karo ki tune '.env' file banayi hai aur usme VITE_GEMINI_API_KEY=AIza... daala hai.");
    } else if (finalKey.startsWith("sk-or-")) {
      console.error("TARA ERROR: Tum 'OpenRouter' key use kar rahe ho (sk-or-...). Ye yahan nahi chalegi! Please Google AI Studio se 'AIza...' wali key lo: https://aistudio.google.com/app/apikey");
      return ""; // Force empty so it doesn't try to call with invalid key
    }
  }

  return finalKey;
};

export async function getTaraResponse(prompt: string, history: { sender: "user" | "tara", text: string }[] = []): Promise<string> {
  try {
    const apiKey = getApiKey();
    if (!apiKey) throw new Error("An API Key must be set when running in a browser");
    
    const client = new GoogleGenAI({ apiKey });
    
    const now = new Date();
    const currentDate = now.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Kolkata' });
    const currentTime = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
    const dynamicSystemInstruction = `${systemInstruction}\n\nToday's Date: ${currentDate}\nCurrent Time (IST): ${currentTime}`;

    const recentHistory = history.slice(-10);
    const contents: any[] = recentHistory.map(msg => ({
      role: msg.sender === "user" ? "user" : "model",
      parts: [{ text: msg.text }]
    }));
    contents.push({ role: "user", parts: [{ text: prompt }] });

    const response = await client.models.generateContent({
      model: "gemini-3-flash-preview",
      config: {
        systemInstruction: dynamicSystemInstruction,
        tools: [{ googleSearch: {} }],
      },
      contents: contents,
    });

    return response.text || "Ugh, fine. I have nothing to say.";
  } catch (error: any) {
    console.error("Gemini Error:", error);
    if (error.message?.includes("API Key")) {
      return "Error: Gemini API Key is missing. Please add VITE_GEMINI_API_KEY to your environment.";
    }
    return "Uff, mera dimaag kharab ho gaya hai. Try again later, Shubh.";
  }
}

export async function getTaraAudio(text: string): Promise<string | null> {
  try {
    const apiKey = getApiKey();
    if (!apiKey) throw new Error("An API Key must be set when running in a browser");
    
    const client = new GoogleGenAI({ apiKey });
    const response = await client.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: "Kore" },
          },
        },
      },
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
  } catch (error) {
    console.error("TTS Error:", error);
    return null;
  }
}

