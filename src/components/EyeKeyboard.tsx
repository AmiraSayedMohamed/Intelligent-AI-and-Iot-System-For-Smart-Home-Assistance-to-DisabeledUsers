import React, { useState, useEffect } from 'react';
    import { motion, AnimatePresence } from 'framer-motion';
    import { Delete, Space, Volume2, Send, Mic } from 'lucide-react';
    import EyeButton from './EyeButton';
    import { toast } from 'react-toastify';

    const KEYS = [
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
      ['Z', 'X', 'C', 'V', 'B', 'N', 'M']
    ];

    const DICTIONARY = [
      'HELLO', 'HELP', 'WATER', 'FOOD', 'LIGHTS', 'TEMPERATURE', 'THANK YOU', 'PLEASE', 'YES', 'NO', 'HOME', 'BED', 'TV', 'DOOR',
      'I NEED HELP', 'TURN ON LIGHT', 'TURN OFF LIGHT', 'CALL MY FAMILY',
      'مرحبا', 'مساعدة', 'مياه', 'طعام', 'نور', 'تكييف', 'تلفزيون', 'باب', 'شكرا', 'من فضلك',
      'عايز مساعدة', 'افتح النور', 'اقفل النور', 'عايز مياه', 'كلم اهلي', 'اتصل بالدكتور'
    ];

    type SpeechRecognitionCtor = new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: ((event: { error: string }) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };

    declare global {
      interface Window {
        webkitSpeechRecognition?: SpeechRecognitionCtor;
        SpeechRecognition?: SpeechRecognitionCtor;
      }
    }

    const EyeKeyboard: React.FC = () => {
      const [text, setText] = useState('');
      const [suggestions, setSuggestions] = useState<string[]>([]);
      const [isListening, setIsListening] = useState(false);
      const [lastDeletePressTime, setLastDeletePressTime] = useState<number>(0);
      const deleteTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

      useEffect(() => {
        if (text.length > 0) {
          const lastWord = text.split(' ').pop()?.trim() || '';
          if (lastWord) {
            const search = lastWord.toLowerCase();
            const matches = DICTIONARY.filter(word => word.toLowerCase().startsWith(search) && word.toLowerCase() !== search).slice(0, 4);
            setSuggestions(matches);
          } else {
            setSuggestions([]);
          }
        } else {
          setSuggestions([]);
        }
      }, [text]);

      const handleKeyPress = (key: string) => {
        setText(prev => prev + key);
      };

      const handleBackspace = () => {
        const now = Date.now();
        const timeSinceLastDelete = now - lastDeletePressTime;

        // If pressed within 500ms of last press, clear all
        if (timeSinceLastDelete < 500 && text.length > 0) {
          setText('');
          toast.success('Text cleared!');
          setLastDeletePressTime(0);
          if (deleteTimeoutRef.current) clearTimeout(deleteTimeoutRef.current);
        } else {
          // Normal delete: remove last character
          setText(prev => prev.slice(0, -1));
          setLastDeletePressTime(now);

          // Reset timer after 600ms of no delete presses
          if (deleteTimeoutRef.current) clearTimeout(deleteTimeoutRef.current);
          deleteTimeoutRef.current = setTimeout(() => {
            setLastDeletePressTime(0);
          }, 600);
        }
      };

      const handleSpace = () => {
        setText(prev => prev + ' ');
      };

      const handleSuggestion = (word: string) => {
        const words = text.trimEnd().split(' ');
        words[words.length - 1] = word;
        setText(words.join(' ') + ' ');
      };

      const speakText = () => {
        if (!text) return;
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = /[\u0600-\u06FF]/.test(text) ? 'ar-EG' : 'en-US';
        window.speechSynthesis.speak(utterance);
        toast.info("Speaking text...");
      };

      const startSpeechToText = () => {
        const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!Recognition) {
          toast.error('Speech recognition is not supported in this browser.');
          return;
        }

        const recognition = new Recognition();
        recognition.lang = 'ar-EG';
        recognition.interimResults = true;
        recognition.continuous = false;

        recognition.onresult = (event) => {
          const transcript = Array.from(event.results)
            .map((result) => result[0].transcript)
            .join(' ')
            .trim();
          if (transcript) {
            setText((prev) => `${prev}${prev.endsWith(' ') || prev.length === 0 ? '' : ' '}${transcript} `);
          }
        };

        recognition.onerror = () => {
          toast.error('Speech recognition failed.');
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        setIsListening(true);
        recognition.start();
      };

      const sendMessage = () => {
        if (!text.trim()) {
          toast.warn('Type a message first.');
          return;
        }

        const phone = (import.meta.env.VITE_RELATIVE_PHONE || '').replace(/\D/g, '');
        if (!phone) {
          toast.info('Set VITE_RELATIVE_PHONE in .env to enable direct WhatsApp send.');
          return;
        }

        const url = `https://wa.me/${phone}?text=${encodeURIComponent(text.trim())}`;
        window.open(url, '_blank', 'noopener,noreferrer');
      };

      return (
        <div className="flex flex-col gap-6 w-full max-w-5xl mx-auto">
          {/* Text Display Area */}
          <div className="bg-card border-2 border-border rounded-3xl p-8 shadow-sm min-h-[120px] flex flex-col justify-between">
            <div className="text-3xl font-medium text-foreground tracking-wide">
              {text || <span className="text-muted-foreground italic">Type with your eyes...</span>}
              <motion.span
                animate={{ opacity: [1, 0] }}
                transition={{ duration: 0.8, repeat: Infinity }}
                className="inline-block w-1 h-8 bg-primary ml-1 align-middle"
              />
            </div>
            
            {/* AI Suggestions */}
            <div className="flex gap-3 mt-4">
              <AnimatePresence>
                {suggestions.map((word) => (
                  <motion.button
                    key={word}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    onClick={() => handleSuggestion(word)}
                    className="px-4 py-2 bg-primary/10 text-primary rounded-full text-sm font-bold hover:bg-primary/20 transition-colors"
                  >
                    {word}
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>
          </div>

          {/* Keyboard Grid */}
          <div className="flex flex-col gap-3">
            {KEYS.map((row, i) => (
              <div key={i} className="flex justify-center gap-2">
                {row.map(key => (
                  <EyeButton 
                    key={key} 
                    onClick={() => handleKeyPress(key)}
                    className="w-16 h-16 text-xl font-bold"
                    variant="ghost"
                  >
                    {key}
                  </EyeButton>
                ))}
              </div>
            ))}
            
            <div className="flex justify-center gap-2 mt-2">
              <EyeButton onClick={handleBackspace} variant="danger" className="w-24 h-16" label="Del">
                <Delete size={24} />
              </EyeButton>
              <EyeButton onClick={handleSpace} variant="ghost" className="w-64 h-16" label="Space">
                <Space size={24} />
              </EyeButton>
              <EyeButton onClick={startSpeechToText} variant={isListening ? 'secondary' : 'ghost'} className="w-24 h-16" label={isListening ? 'Listening' : 'STT'}>
                <Mic size={24} />
              </EyeButton>
              <EyeButton onClick={speakText} variant="success" className="w-24 h-16" label="Speak">
                <Volume2 size={24} />
              </EyeButton>
              <EyeButton onClick={sendMessage} variant="primary" className="w-24 h-16" label="Send">
                <Send size={24} />
              </EyeButton>
            </div>
          </div>
        </div>
      );
    };

    export default EyeKeyboard;