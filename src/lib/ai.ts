import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });

export const enhanceJewelryImage = async (base64Image: string, mimeType: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash", // Using reliable 2.0 flash model
    contents: {
      parts: [
        {
          inlineData: {
            data: base64Image.split(",")[1] || base64Image,
            mimeType: mimeType,
          },
        },
        {
          text: "Act as a professional luxury jewelry retoucher. TASK: 1. REMOVE the background COMPLETELY. 2. REMOVE all hands, fingers, skin, props, or pedestals. 3. Place the jewelry on a PURE VIBRANT WHITE (#FFFFFF) studio background. 4. ENHANCE the sparkle of gems and the shine of the metal. 5. CENTER and ALIGN the object perfectly for a high-end catalogue look. 6. KEEP the jewelry design 100% identical. OUTPUT ONLY THE ENHANCED IMAGE.",
        },
      ],
    },
  });

  // Check if we got an image part back
  const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
  if (imagePart?.inlineData) {
    return `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
  }
  
  // Fallback: return original if enhancement fails
  console.warn("AI enhancement didn't return an image, using original.");
  return base64Image;
};

export const generateJewelryMetadata = async (base64Image: string, mimeType: string) => {
  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash",
    contents: {
      parts: [
        {
          inlineData: {
            data: base64Image.split(",")[1] || base64Image,
            mimeType: mimeType,
          },
        },
        {
          text: "Analyze this jewelry image. Provide a high-end marketing name, a refined luxury description, and verify the category (Rings, Necklaces, Bracelets, Earrings). Return in JSON format: { 'name': string, 'description': string, 'category': string }",
        },
      ],
    },
    config: {
      responseMimeType: "application/json",
    },
  });

  return JSON.parse(response.text || "{}");
};
