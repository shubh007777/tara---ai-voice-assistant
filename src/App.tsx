import React, { useState, useEffect, useRef, useCallback } from "react";
import { Mic, MicOff, Loader2, Volume2, VolumeX, Keyboard, Send, Trash2 } from "lucide-react";
import { getTaraResponse, getTaraAudio, resetTaraSession } from "./services/geminiService";
import { processCommand } from "./services/commandService";
import { LiveSessionManager } from "./services/liveService";
import Visualizer, { TaraMood } from "./components/Visualizer";
import PermissionModal from "./components/PermissionModal";
import { playPCM } from "./utils/audioUtils";
import { motion, AnimatePresence } from "motion/react";

type AppState = "idle" | "listening" | "processing" | "speaking";

interface ChatMessage {
  id: string;
  sender: "user" | "tara";
  text: string;
}

declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export default function App() {
  const [appState, setAppState] = useState<AppState>("idle");
  const [mood, setMood] = useState<TaraMood>("idle");
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem("tara_chat_history");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse chat history", e);
      }
    }
    return [];
  });
  const [showMessages, setShowMessages] = useState(true);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
    localStorage.setItem("tara_chat_history", JSON.stringify(messages));
  }, [messages]);

  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    if (liveSessionRef.current) {
      liveSessionRef.current.isMuted = isMuted;
    }
  }, [isMuted]);

  const [showTextInput, setShowTextInput] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [isSessionActive, setIsSessionActive] = useState(false);

  const liveSessionRef = useRef<LiveSessionManager | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (appState === "idle" && messages.length > 0) {
      const timer = setTimeout(() => {
        // Only auto-hide if session is not active
        if (!isSessionActive) {
          // setShowMessages(false);
        }
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [appState, messages.length, isSessionActive]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, appState]);

  const updateMoodFromText = useCallback((text: string) => {
    const moodMatch = text.match(/\[(ANGRY|LOVE|HAPPY|CALM|SAD|EXCITED|ROASTING)\]/i);
    if (moodMatch) {
      const detectedMood = moodMatch[1].toLowerCase() as TaraMood;
      setMood(detectedMood);
      return text.replace(moodMatch[0], "").trim();
    }
    return text;
  }, []);

  const handleTextCommand = useCallback(async (finalTranscript: string) => {
    if (!finalTranscript.trim()) {
      setAppState("idle");
      return;
    }

    setMessages((prev) => [...prev, { id: Date.now().toString(), sender: "user", text: finalTranscript }]);
    
    // If live session is active, send text through it
    if (isSessionActive && liveSessionRef.current) {
      liveSessionRef.current.sendText(finalTranscript);
      return;
    }

    setAppState("processing");

    // 1. Check for browser commands
    const commandResult = processCommand(finalTranscript);

    let responseText = "";

    if (commandResult.isBrowserAction) {
      responseText = commandResult.action;
      const cleanText = updateMoodFromText(responseText);
      setMessages((prev) => [...prev, { id: Date.now().toString() + "-z", sender: "tara", text: cleanText }]);
      
      if (!isMuted) {
        setAppState("speaking");
        const audioBase64 = await getTaraAudio(cleanText);
        if (audioBase64) {
          await playPCM(audioBase64);
        }
      }

      setAppState("idle");

      setTimeout(() => {
        if (commandResult.url) {
          window.open(commandResult.url, "_blank");
        }
      }, 1500);
    } else {
      // 2. General Chit-Chat via Gemini
      responseText = await getTaraResponse(finalTranscript, messagesRef.current);
      const cleanText = updateMoodFromText(responseText);
      setMessages((prev) => [...prev, { id: Date.now().toString() + "-z", sender: "tara", text: cleanText }]);
      
      if (!isMuted) {
        setAppState("speaking");
        const audioBase64 = await getTaraAudio(cleanText);
        if (audioBase64) {
          await playPCM(audioBase64);
        }
      }
      setAppState("idle");
    }
  }, [isMuted, isSessionActive, updateMoodFromText]);

  useEffect(() => {
    return () => {
      if (liveSessionRef.current) {
        liveSessionRef.current.stop();
      }
    };
  }, []);

  const [errorType, setErrorType] = useState<"microphone" | "apikey" | null>(null);

  const toggleListening = async () => {
    if (isSessionActive) {
      setIsSessionActive(false);
      if (liveSessionRef.current) {
        liveSessionRef.current.stop();
        liveSessionRef.current = null;
      }
      setAppState("idle");
      setMood("idle");
      resetTaraSession();
    } else {
      try {
        setErrorType(null);
        setIsSessionActive(true);
        resetTaraSession();
        
        const session = new LiveSessionManager();
        session.isMuted = isMuted;
        liveSessionRef.current = session;
        
        session.onStateChange = (state) => {
          setAppState(state);
        };
        
        session.onMessage = (sender, text) => {
          const cleanText = sender === "tara" ? updateMoodFromText(text) : text;
          setMessages((prev) => [...prev, { id: Date.now().toString() + "-" + sender, sender, text: cleanText }]);
          setShowMessages(true);
        };
        
        session.onCommand = (url) => {
          setTimeout(() => {
            window.open(url, "_blank");
          }, 1000);
        };

        await session.start();
      } catch (e: any) {
        console.error("Failed to start session", e);
        if (e.message?.includes("API Key")) {
          setErrorType("apikey");
        } else {
          setErrorType("microphone");
        }
        setShowPermissionModal(true);
        setIsSessionActive(false);
        setAppState("idle");
      }
    }
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    
    handleTextCommand(textInput);
    setTextInput("");
    setShowTextInput(false);
  };

  return (
    <div className="h-[100dvh] w-screen bg-[#050505] text-white flex flex-col items-center justify-between font-sans relative overflow-hidden m-0 p-0">
      {showPermissionModal && (
        <PermissionModal 
          errorType={errorType}
          onClose={() => { setShowPermissionModal(false); setErrorType(null); }} 
        />
      )}

      {/* Cinematic Background Gradients with Continuous Evolution */}
      <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none">
        <motion.div 
          animate={{ 
            backgroundColor: mood === "angry" ? "rgba(153, 27, 27, 0.35)" : 
                           mood === "love" ? "rgba(131, 24, 67, 0.35)" :
                           mood === "happy" ? "rgba(146, 64, 14, 0.35)" :
                           mood === "calm" ? "rgba(12, 74, 110, 0.35)" :
                           mood === "sad" ? "rgba(30, 41, 59, 0.35)" :
                           mood === "excited" ? "rgba(88, 28, 235, 0.35)" :
                           mood === "roasting" ? "rgba(67, 20, 7, 0.35)" :
                           [
                             "rgba(147, 51, 234, 0.5)",
                             "rgba(219, 39, 119, 0.5)",
                             "rgba(245, 158, 11, 0.5)",
                             "rgba(56, 189, 248, 0.5)",
                             "rgba(168, 85, 247, 0.5)",
                             "rgba(147, 51, 234, 0.5)"
                           ]
          }}
          transition={{ 
            backgroundColor: mood === "idle" ? { duration: 5, repeat: Infinity, ease: "linear" } : { duration: 1.5 } 
          }}
          className="absolute top-[-25%] left-[-15%] w-[80%] h-[80%] blur-[160px] rounded-full opacity-80" 
        />
        <motion.div 
          animate={{ 
            backgroundColor: mood === "angry" ? "rgba(239, 68, 68, 0.25)" : 
                           mood === "love" ? "rgba(236, 72, 153, 0.25)" :
                           mood === "happy" ? "rgba(245, 158, 11, 0.25)" :
                           mood === "calm" ? "rgba(56, 189, 248, 0.25)" :
                           mood === "sad" ? "rgba(148, 163, 184, 0.25)" :
                           mood === "excited" ? "rgba(168, 85, 247, 0.25)" :
                           mood === "roasting" ? "rgba(249, 115, 22, 0.25)" :
                           [
                             "rgba(236, 72, 153, 0.45)",
                             "rgba(251, 191, 36, 0.45)",
                             "rgba(56, 189, 248, 0.45)",
                             "rgba(168, 85, 247, 0.45)",
                             "rgba(236, 72, 153, 0.45)"
                           ]
          }}
          transition={{ 
            backgroundColor: mood === "idle" ? { duration: 8, repeat: Infinity, ease: "linear" } : { duration: 1.5 } 
          }}
          className="absolute bottom-[-25%] right-[-15%] w-[80%] h-[80%] blur-[160px] rounded-full opacity-80" 
        />
      </div>

      {/* Header */}
      <header className="absolute top-0 left-0 w-full flex justify-between items-center z-30 shrink-0 px-6 py-4 md:px-12 md:py-6 backdrop-blur-sm bg-black/10">
        <div className="flex items-center gap-3">
          <motion.div 
            animate={{ 
              background: [
                "linear-gradient(to top right, #8b5cf6, #ec4899)",
                "linear-gradient(to top right, #ec4899, #f59e0b)",
                "linear-gradient(to top right, #f59e0b, #38bdf8)",
                "linear-gradient(to top right, #38bdf8, #8b5cf6)"
              ]
            }}
            transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
            className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg shadow-lg text-white"
          >
            T
          </motion.div>
          <h1 className="text-2xl font-serif font-medium tracking-wider opacity-90 text-white leading-none">Tara</h1>
        </div>
        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <>
              <button
                onClick={() => setShowMessages(!showMessages)}
                className={`p-2 rounded-full transition-colors border border-white/10 ${showMessages ? "bg-violet-500/20 text-violet-300" : "bg-white/5 hover:bg-white/10"}`}
                title={showMessages ? "Hide Chat" : "Show Chat"}
              >
                <Keyboard size={18} className="opacity-70" />
              </button>
              <button
                onClick={() => {
                  setMessages([]);
                  resetTaraSession();
                  localStorage.removeItem("tara_chat_history");
                  setShowMessages(false);
                }}
                className="p-2 rounded-full bg-white/5 hover:bg-red-500/20 hover:text-red-400 transition-colors border border-white/10"
                title="Clear Chat History"
              >
                <Trash2 size={18} className="opacity-70" />
              </button>
            </>
          )}
          <button
            onClick={() => setIsMuted(!isMuted)}
            className={`p-2 rounded-full transition-colors border border-white/10 ${isMuted ? "bg-red-500/20 text-red-400" : "bg-white/5 hover:bg-white/10"}`}
            title={isMuted ? "Unmute" : "Mute"}
          >
            {isMuted ? (
              <VolumeX size={18} className="opacity-70" />
            ) : (
              <Volume2 size={18} className="opacity-70" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content - Visualizer & Chat */}
      <main className="absolute inset-0 flex flex-row items-center justify-between w-full h-full z-10 overflow-hidden pt-20 pb-24 px-4 md:px-12 pointer-events-none">
        
        {/* Left Column: Tara Status */}
        <div className="flex w-[30%] lg:w-[25%] h-full flex-col justify-center gap-4 z-10">
          <div className="h-6">
            <AnimatePresence>
              {appState === "processing" && (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex items-center gap-2 text-cyan-300/80 text-sm md:text-base italic font-serif"
                >
                  <Loader2 size={16} className="animate-spin" />
                  Replying...
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Center Visualizer (Fixed Full Screen Background) */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
          <Visualizer 
            state={appState} 
            mood={mood} 
            isMuted={isMuted} 
            onToggleMute={() => setIsMuted(!isMuted)}
          />
        </div>

        {/* Right Column: User Status */}
        <div className="flex w-[30%] lg:w-[25%] h-full flex-col justify-center gap-4 z-10">
          <div className="h-6 flex justify-end">
            <AnimatePresence>
              {appState === "listening" && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="flex items-center gap-2 text-violet-300/80 text-sm md:text-base italic"
                >
                  <div className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
                  Listening...
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

      </main>

      {/* Messages Overlay */}
      <AnimatePresence>
        {showMessages && messages.length > 0 && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-end p-6 md:p-12 pb-48 lg:pb-36"
          >
            <div className="w-full max-w-2xl mx-auto flex flex-col gap-4 overflow-y-auto max-h-[50vh] scrollbar-hide pointer-events-auto pr-2">
              {messages.map((msg, idx) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, x: msg.sender === "user" ? 20 : -20, y: 10 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  className={`flex relative group ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div 
                    className={`relative max-w-[85%] rounded-2xl px-6 py-3 text-sm md:text-base leading-relaxed ${
                      msg.sender === "user" 
                        ? "bg-white/10 text-white backdrop-blur-md border border-white/10 rounded-br-none" 
                        : "bg-violet-900/40 text-violet-50 backdrop-blur-md border border-violet-500/30 rounded-bl-none overflow-hidden"
                    }`}
                  >
                    {/* AI Response Glow Animation */}
                    {msg.sender === "tara" && idx === messages.length - 1 && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ 
                          opacity: [0, 0.4, 0],
                          scale: [0.8, 1.2, 1.4]
                        }}
                        transition={{ duration: 2, ease: "easeOut" }}
                        className="absolute inset-0 bg-white blur-2xl pointer-events-none z-[-1]"
                      />
                    )}
                    {msg.text}
                  </div>
                  
                  {/* Quick Close Button on hover for AI messages */}
                  {msg.sender === "tara" && (
                    <button 
                      onClick={() => setShowMessages(false)}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <VolumeX size={12} />
                    </button>
                  )}
                </motion.div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Controls */}
      <footer className="absolute bottom-0 left-0 w-full flex flex-col items-center justify-center pb-6 md:pb-8 z-20 shrink-0 gap-4">
        <AnimatePresence>
          {showTextInput && (
            <motion.form 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              onSubmit={handleTextSubmit}
              className="w-full max-w-md flex items-center gap-2 bg-white/5 border border-white/10 rounded-full p-1 pl-4 backdrop-blur-md shadow-2xl"
            >
              <input 
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Type a message to Tara..."
                className="flex-1 bg-transparent border-none outline-none text-white placeholder:text-white/30 text-sm"
                autoFocus
              />
              <button 
                type="submit"
                disabled={!textInput.trim()}
                className="p-2 rounded-full bg-violet-500 hover:bg-violet-600 disabled:opacity-50 disabled:hover:bg-violet-500 transition-colors"
              >
                <Send size={16} />
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-4">
          <button
            onClick={toggleListening}
            className={`
              group relative flex items-center gap-3 px-8 py-4 rounded-full font-medium tracking-wide transition-all duration-300 shadow-2xl
              ${
                isSessionActive
                  ? "bg-red-500/20 text-red-400 border border-red-500/50 hover:bg-red-500/30"
                  : "bg-white/10 text-white border border-white/20 hover:bg-white/20 hover:scale-105"
              }
            `}
          >
            {isSessionActive ? (
              <>
                <MicOff size={20} />
                <span>End Session</span>
              </>
            ) : (
              <>
                <Mic size={20} className="group-hover:animate-bounce" />
                <span>Start Session</span>
              </>
            )}
          </button>
          
          {!isSessionActive && (
            <button
              onClick={() => setShowTextInput(!showTextInput)}
              className="p-4 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 transition-colors shadow-2xl"
              title="Type instead"
            >
              <Keyboard size={20} className="opacity-70" />
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
