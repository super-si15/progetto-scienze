
import React, { useEffect, useRef, useState, FormEvent } from 'react';
import { getMapInfo } from './services/geminiService';
import type { ChatMessage, Place } from './types';
import { LoadingSpinner } from './components/LoadingSpinner';
import { SendIcon } from './components/SendIcon';
import { UserIcon } from './components/UserIcon';
import { BotIcon } from './components/BotIcon';
import { SparklesIcon } from './components/SparklesIcon';

// Extend the Window interface for Google Maps
declare global {
  interface Window {
    google: any;
    initMap: () => void;
  }
}

// Define the initial static locations outside the component for stability
const staticLocations = [
  {
    name: 'Via Valdagno, 39',
    position: { lat: 41.94833, lng: 12.47444 },
    description: 'La mia casa.',
  },
  {
    name: 'Istituto Gesù Maria',
    position: { lat: 41.94500, lng: 12.47250 },
    description: 'Noto istituto scolastico, la scuola che frequento.',
  },
  {
    name: 'Cortile della Parrocchia Preziosissimo Sangue',
    position: { lat: 41.9456, lng: 12.4743 },
    description: 'Il nostro punto di ritrovo per giocare a calcio.',
  },
  {
    name: 'Don Choc',
    position: { lat: 41.94556, lng: 12.47333 },
    description: 'Famosa paninoteca e creperia, un punto di ritrovo storico del quartiere.',
  },
  {
    name: 'Ponte Milvio',
    position: { lat: 41.9363, lng: 12.4668 },
    description: 'Antico ponte romano, famoso per i lucchetti degli innamorati e la movida.',
  },
];

const App: React.FC = () => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const infoWindow = useRef<any>(null);
  const isMapInitialized = useRef(false);
  const dynamicMarkers = useRef<any[]>([]);
  const chatHistoryRef = useRef<HTMLDivElement>(null);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [userLocation, setUserLocation] = useState<{latitude: number, longitude: number} | null>(null);

  const updateMapMarkers = (places: Place[]) => {
    if (!mapInstance.current) return;
    
    dynamicMarkers.current.forEach(marker => marker.setMap(null));
    dynamicMarkers.current = [];

    const bounds = new window.google.maps.LatLngBounds();

    places.forEach(place => {
      const position = { lat: place.latitude, lng: place.longitude };
      const marker = new window.google.maps.Marker({
        position,
        map: mapInstance.current,
        title: place.name,
      });
      
      marker.addListener('click', () => {
        const contentString = `
          <div style="color: #333; font-family: Arial, sans-serif; font-size: 14px; max-width: 200px;">
            <h2 style="margin: 0 0 8px 0; font-size: 16px; font-weight: bold;">${place.name}</h2>
            <p style="margin: 0;">${place.description || 'Nessuna descrizione disponibile.'}</p>
          </div>
        `;
        infoWindow.current.setContent(contentString);
        infoWindow.current.open(mapInstance.current, marker);
      });

      dynamicMarkers.current.push(marker);
      bounds.extend(position);
    });

    if (places.length > 0) {
      mapInstance.current.fitBounds(bounds);
      if (places.length === 1) {
          mapInstance.current.setZoom(17);
      }
      mapInstance.current.setTilt(45);
    }
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!userInput.trim() || isLoading) return;

    const newUserMessage: ChatMessage = { sender: 'user', text: userInput };
    setChatHistory(prev => [...prev, newUserMessage]);
    setUserInput('');
    setIsLoading(true);

    try {
      const response = await getMapInfo(userInput, userLocation);
      const newBotMessage: ChatMessage = {
        sender: 'model',
        text: response.text || "Non ho trovato risultati, prova con un'altra domanda.",
        groundingChunks: response.groundingChunks,
      };
      setChatHistory(prev => [...prev, newBotMessage]);
      
      if (response.places && response.places.length > 0) {
        updateMapMarkers(response.places);
      }

    } catch (error) {
      console.error(error);
      const errorMessage: ChatMessage = {
        sender: 'model',
        text: "C'è stato un errore. Riprova più tardi.",
      };
      setChatHistory(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (chatHistoryRef.current) {
      chatHistoryRef.current.scrollTop = chatHistoryRef.current.scrollHeight;
    }
  }, [chatHistory]);
  
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(position => {
        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      }, () => {
        console.warn("Geolocation permission denied. Using default map center.");
      });
    }

    const initMap = () => {
      if (!mapRef.current || isMapInitialized.current || !window.google) return;

      const mapOptions = {
        tilt: 45,
        heading: 340,
        disableDefaultUI: true,
        mapTypeId: 'satellite',
        minZoom: 15,
        restriction: {
          latLngBounds: { north: 41.950, south: 41.925, east: 12.485, west: 12.460 },
          strictBounds: true,
        },
      };
      
      const map = new window.google.maps.Map(mapRef.current, mapOptions);
      mapInstance.current = map;
      infoWindow.current = new window.google.maps.InfoWindow();
      isMapInitialized.current = true;
      
      const bounds = new window.google.maps.LatLngBounds();

      staticLocations.forEach(location => {
        const marker = new window.google.maps.Marker({
          position: location.position,
          map: map,
          title: location.name,
        });

        marker.addListener('click', () => {
          const contentString = `
            <div style="color: #333; font-family: Arial, sans-serif; font-size: 14px; max-width: 200px;">
              <h2 style="margin: 0 0 8px 0; font-size: 16px; font-weight: bold;">${location.name}</h2>
              <p style="margin: 0;">${location.description}</p>
            </div>
          `;
          infoWindow.current.setContent(contentString);
          infoWindow.current.open(map, marker);
        });
        
        bounds.extend(marker.getPosition());
      });
      
      map.fitBounds(bounds);
      map.setTilt(45);
      map.setHeading(340);
    };
    
    window.initMap = initMap;

    const scriptId = 'google-maps-script';
    if (!document.getElementById(scriptId)) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = `https://maps.googleapis.com/maps/api/js?callback=initMap`;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
    } else if (window.google && !isMapInitialized.current) {
        initMap();
    }
  }, []);

  return (
    <div className="h-screen w-screen bg-gray-900 text-white font-sans relative overflow-hidden">
      <div ref={mapRef} className="w-full h-full" />
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
        <div className="absolute top-0 left-0 w-full p-4 bg-gradient-to-b from-gray-900/80 to-transparent z-10">
            <h1 className="text-2xl font-bold text-white shadow-lg flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                Mappa di Corso Francia
            </h1>
        </div>
      </div>
      
      {/* Chat Interface */}
      <div className="absolute bottom-5 right-5 z-20">
        {!isChatOpen ? (
          <button
            onClick={() => setIsChatOpen(true)}
            className="bg-cyan-500 hover:bg-cyan-600 text-white rounded-full p-4 shadow-lg transition-transform transform hover:scale-110"
            aria-label="Apri chat"
          >
            <SparklesIcon className="w-8 h-8" />
          </button>
        ) : (
          <div className="w-96 h-[60vh] bg-gray-800/90 backdrop-blur-sm rounded-lg shadow-2xl flex flex-col overflow-hidden transition-all duration-300 ease-in-out">
            <div className="p-3 bg-gray-700/50 flex justify-between items-center">
              <h2 className="font-bold">Chiedi alla mappa</h2>
              <button onClick={() => setIsChatOpen(false)} className="text-gray-400 hover:text-white text-2xl leading-none" aria-label="Chiudi chat">&times;</button>
            </div>

            <div ref={chatHistoryRef} className="flex-1 p-3 space-y-4 overflow-y-auto">
              {chatHistory.map((msg, index) => (
                <div key={index} className={`flex items-start gap-2.5 ${msg.sender === 'user' ? 'justify-end' : ''}`}>
                  {msg.sender === 'model' && <div className="p-1.5 bg-cyan-400 rounded-full self-end"><BotIcon /></div>}
                  <div className={`p-3 rounded-lg max-w-xs ${msg.sender === 'user' ? 'bg-blue-600 rounded-br-none' : 'bg-gray-700 rounded-bl-none'}`}>
                    <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                    {msg.groundingChunks && (
                      <div className="mt-2 pt-2 border-t border-gray-600">
                         <p className="text-xs text-gray-400">Fonti:</p>
                         <ul className="text-xs list-disc list-inside">
                          {msg.groundingChunks.map((chunk, i) => (
                            <li key={i}><a href={chunk.maps.uri} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">{chunk.maps.title}</a></li>
                          ))}
                         </ul>
                      </div>
                    )}
                  </div>
                   {msg.sender === 'user' && <div className="p-1.5 bg-blue-600 rounded-full self-end"><UserIcon /></div>}
                </div>
              ))}
              {isLoading && (
                 <div className="flex items-start gap-2.5">
                    <div className="p-1.5 bg-cyan-400 rounded-full self-end"><BotIcon /></div>
                    <div className="p-3 rounded-lg bg-gray-700 rounded-bl-none"><LoadingSpinner /></div>
                 </div>
              )}
            </div>

            <form onSubmit={handleSendMessage} className="p-3 border-t border-gray-700/50 flex items-center gap-2">
              <input
                type="text"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                placeholder="Cosa cerchi?"
                className="flex-1 bg-gray-700 rounded-full py-2 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                disabled={isLoading}
              />
              <button type="submit" disabled={isLoading} className="bg-cyan-500 hover:bg-cyan-600 text-white rounded-full p-2.5 disabled:bg-gray-600 transition">
                <SendIcon />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
