import { GoogleGenAI, Type, Schema, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { TranslationItem } from "../types";

// Define the schema for the Gemini response
const translationSchema: Schema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      original_japanese: {
        type: Type.STRING,
        description: "The original Japanese text found in the bubble.",
      },
      translated_chinese: {
        type: Type.STRING,
        description: "The text translated into natural, colloquial Simplified Chinese suitable for a manga context.",
      },
      ymin: { type: Type.NUMBER, description: "Top coordinate (0-1) of the text bounding box" },
      xmin: { type: Type.NUMBER, description: "Left coordinate (0-1) of the text bounding box" },
      ymax: { type: Type.NUMBER, description: "Bottom coordinate (0-1) of the text bounding box" },
      xmax: { type: Type.NUMBER, description: "Right coordinate (0-1) of the text bounding box" },
    },
    required: ["translated_chinese", "ymin", "xmin", "ymax", "xmax"],
  },
};

export const analyzeMangaPage = async (base64Image: string): Promise<TranslationItem[]> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    const prompt = `
      You are an expert manga translator and typesetter. 
      Analyze the provided manga page image.
      1. Identify all speech bubbles, thought bubbles, and narration boxes containing Japanese text.
      2. Extract the Japanese text.
      3. Translate the text into natural Simplified Chinese.
      4. Determine the bounding box for the **Japanese text content** itself.
         - The bounding box must **tightly enclose the text characters**. 
         - **DO NOT** include the entire white speech bubble if there is extra whitespace.
         - **DO NOT** cover artwork or bubble tails.
         - The goal is to create a minimal white patch that just covers the original text.
      
      Return a JSON array where each item represents a bubble.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash", 
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/png", 
              data: base64Image,
            },
          },
          {
            text: prompt,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: translationSchema,
        systemInstruction: "You are a helpful assistant that translates manga.",
        temperature: 0.4,
        // Critical: Disable safety settings to prevent blocking manga scenes (fights, shouting, etc.)
        safetySettings: [
          {
            category: HarmCategory.HARM_CATEGORY_HARASSMENT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
        ],
      },
    });

    const jsonText = response.text;
    
    // Check if response was blocked or empty
    if (!jsonText) {
      const candidate = response.candidates?.[0];
      if (candidate?.finishReason && candidate.finishReason !== 'STOP') {
        throw new Error(`AI生成中断: ${candidate.finishReason} (可能涉及敏感内容)`);
      }
      throw new Error("API未返回有效数据，请重试");
    }

    const rawData = JSON.parse(jsonText);
    
    return rawData.map((item: any, index: number) => ({
      id: `bubble-${index}-${Date.now()}`,
      originalText: item.original_japanese,
      translatedText: item.translated_chinese,
      box: {
        ymin: item.ymin,
        xmin: item.xmin,
        ymax: item.ymax,
        xmax: item.xmax,
      },
    }));

  } catch (error) {
    console.error("Error analyzing manga:", error);
    // Propagate the actual error message
    throw error;
  }
};
