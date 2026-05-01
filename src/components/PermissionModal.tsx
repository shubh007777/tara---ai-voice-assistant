import React from 'react';
import { motion } from 'motion/react';
import { MicOff, Key, AlertCircle } from 'lucide-react';

interface Props {
  onClose: () => void;
  errorType: "microphone" | "apikey" | null;
}

export default function PermissionModal({ onClose, errorType }: Props) {
  const isApiKeyError = errorType === "apikey";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md bg-[#111] border border-white/10 rounded-3xl p-8 shadow-2xl flex flex-col items-center text-center relative overflow-hidden"
      >
        <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${isApiKeyError ? "from-yellow-500 to-orange-500" : "from-red-500 to-orange-500"}`} />
        
        <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-6 ${isApiKeyError ? "bg-yellow-500/20" : "bg-red-500/20"}`}>
          {isApiKeyError ? (
            <Key size={32} className="text-yellow-400" />
          ) : (
            <MicOff size={32} className="text-red-400" />
          )}
        </div>
        
        <h2 className="text-2xl font-serif font-medium text-white mb-3">
          {isApiKeyError ? "API Key Missing" : "Microphone Blocked"}
        </h2>
        
        <p className="text-white/60 text-sm mb-6 leading-relaxed">
          {isApiKeyError 
            ? "Standalone deployments (like GitHub/Vercel) require your own Gemini API Key. AI Studio's key is only for the preview environment."
            : "Your browser has blocked microphone access for this site. Tara cannot hear you until you allow it."
          }
        </p>
        
        <div className="bg-white/5 border border-white/10 rounded-xl p-4 text-left w-full mb-8">
          <p className="text-sm text-white/80 font-medium mb-2">How to fix this:</p>
          {isApiKeyError ? (
            <ul className="text-xs text-white/60 list-disc pl-4 space-y-2">
              <li>Get an API Key from <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-yellow-400 underline">Google AI Studio</a>.</li>
              <li>Add it to your environment variables (Secrets) as <code>VITE_GEMINI_API_KEY</code>.</li>
              <li>If running locally, update the <code>.env</code> file.</li>
            </ul>
          ) : (
            <ol className="text-xs text-white/60 list-decimal pl-4 space-y-2">
              <li>Click the <strong>lock icon (🔒)</strong> or <strong>tune icon (⚙️)</strong> next to the URL bar at the top of your browser.</li>
              <li>Find <strong>Microphone</strong> and change it to <strong>Allow</strong>.</li>
              <li>Refresh this page.</li>
            </ol>
          )}
        </div>
        
        <div className="flex flex-col w-full gap-3">
          {!isApiKeyError && (
            <button 
              onClick={() => window.location.reload()}
              className="w-full py-3 px-4 bg-white text-black font-medium rounded-xl hover:bg-gray-200 transition-colors"
            >
              Refresh Page
            </button>
          )}
          <button 
            onClick={onClose}
            className="w-full py-3 px-4 bg-white/5 text-white/70 font-medium rounded-xl hover:bg-white/10 transition-colors"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
}
