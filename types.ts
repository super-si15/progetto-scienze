export interface ChatMessage {
  sender: 'user' | 'model';
  text: string;
  groundingChunks?: GroundingChunk[] | null;
}

export interface GroundingChunk {
  maps: {
    uri: string;
    title: string;
  };
}

export interface Coordinates {
    latitude: number;
    longitude: number;
}

export interface Place {
  name: string;
  latitude: number;
  longitude: number;
  description?: string;
}
