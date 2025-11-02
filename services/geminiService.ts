import { GoogleGenAI, FunctionDeclaration, Type } from "@google/genai";
import type { GroundingChunk, Coordinates, Place } from '../types';

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

interface MapInfoResponse {
  text: string;
  groundingChunks: GroundingChunk[] | null;
  places: Place[] | null;
}

const showPlacesOnMapFunctionDeclaration: FunctionDeclaration = {
    name: 'showPlacesOnMap',
    description: "Displays a list of places on the user's map. Use this when the user asks to find, see, or show locations like restaurants, museums, shops, etc.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        places: {
          type: Type.ARRAY,
          description: "An array of places to display on the map.",
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING, description: "The name of the place." },
              latitude: { type: Type.NUMBER, description: "The latitude of the place." },
              longitude: { type: Type.NUMBER, description: "The longitude of the place." },
              description: { type: Type.STRING, description: "A brief description or interesting fact about the place." }
            },
            required: ['name', 'latitude', 'longitude']
          }
        }
      },
      required: ['places']
    }
  };

export const getMapInfo = async (prompt: string, coordinates: Coordinates | null): Promise<MapInfoResponse> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        // FIX: Removed `googleMaps` tool as it cannot be used with `functionDeclarations`.
        // Prioritizing function calling to get structured data for map markers.
        tools: [
            { functionDeclarations: [showPlacesOnMapFunctionDeclaration] },
        ],
        ...(coordinates && {
          toolConfig: {
            retrievalConfig: {
              latLng: {
                latitude: coordinates.latitude,
                longitude: coordinates.longitude,
              }
            }
          }
        }),
      },
    });

    const text = response.text;
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || null;
    let places: Place[] | null = null;
    
    const functionCalls = response.functionCalls;
    if (functionCalls) {
      const showPlacesCall = functionCalls.find(fc => fc.name === 'showPlacesOnMap');
      if (showPlacesCall && showPlacesCall.args.places) {
        places = showPlacesCall.args.places as Place[];
      }
    }
    
    return { text, groundingChunks, places };

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Failed to get information from Gemini API.");
  }
};