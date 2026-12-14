import { useState, useEffect, useRef, useCallback } from 'react';
import { VoiceSettings } from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

const FEMALE_VOICE_HINTS = [
  'neerja',
  'swara',
  'heera',
  'kalpana',
  'aditi',
  'raveena',
  'priya',
  'aria',
  'jenny',
  'zira',
  'samantha',
  'victoria',
  'karen',
  'moira',
  'susan',
  'hazel',
  'sonia',
  'libby',
  'female',
  'google uk english female',
  'google us english',
  'google हिन्दी',
  'google hindi',
];

export function pickPreferredFemaleVoice(
  voices: SpeechSynthesisVoice[],
  preferredURI: string,
  lang: string
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  if (preferredURI) {
    const exact = voices.find((v) => v.voiceURI === preferredURI);
    if (exact) return exact;
  }

  const normalizedLang = lang.toLowerCase();
  const isHindi = normalizedLang.startsWith('hi');

  const scoreVoice = (voice: SpeechSynthesisVoice): number => {
    const nameLower = voice.name.toLowerCase();
    const voiceLang = voice.lang.toLowerCase();
    let score = 0;

    if (isHindi) {
      if (voiceLang.startsWith('hi')) score += 45;
      else if (voiceLang === 'en-in') score += 25;
    } else {
      if (voiceLang === 'en-in') score += 35;
      else if (voiceLang === 'en-gb' || voiceLang === 'en-us') score += 30;
      else if (voiceLang.startsWith('en')) score += 20;
    }

    if (FEMALE_VOICE_HINTS.some((hint) => nameLower.includes(hint))) {
      score += 40;
    }
    if (nameLower.includes('natural') || nameLower.includes('online') || nameLower.includes('google')) {
      score += 18;
    }
    if (nameLower.includes('male') || nameLower.includes('david') || nameLower.includes('mark') || nameLower.includes('prabhat')) {
      score -= 30;
    }

    return score;
  };

  const sorted = [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a));
  return sorted[0] ?? null;
}

export function useSpeechAssistant(
  settings: VoiceSettings,
  onFinalTranscript: (transcript: string) => void
) {
  const [recognitionSupported, setRecognitionSupported] = useState(false);
  const [synthesisSupported, setSynthesisSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  useEffect(() => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    setRecognitionSupported(Boolean(SpeechRec));
    setSynthesisSupported(typeof window !== 'undefined' && 'speechSynthesis' in window);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        const list = window.speechSynthesis.getVoices();
        if (list.length > 0) {
          setVoices(list);
        }
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
      return () => {
        window.speechSynthesis.onvoiceschanged = null;
      };
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string, overrideLang?: string, onFinished?: () => void) => {
      if (!settings.voiceEnabled || !text.trim()) {
        onFinished?.();
        return;
      }
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onFinished?.();
        return;
      }

      window.speechSynthesis.cancel();
      const cleanText = text
        .replace(/[*_`#]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      const hasDevanagari = /[\u0900-\u097F]/.test(cleanText);
      const targetLang = overrideLang || (hasDevanagari ? 'hi-IN' : settings.recognitionLang);

      const availableVoices = voices.length ? voices : window.speechSynthesis.getVoices();
      const chosen = pickPreferredFemaleVoice(availableVoices, settings.selectedVoiceURI, targetLang);

      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
      } else {
        utterance.lang = targetLang;
      }

      utterance.rate = Math.min(1.6, Math.max(0.7, settings.speechRate));
      utterance.pitch = Math.min(1.5, Math.max(0.7, settings.speechPitch));

      let doneCalled = false;
      const finish = () => {
        setIsSpeaking(false);
        if (!doneCalled) {
          doneCalled = true;
          onFinished?.();
        }
      };

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = finish;
      utterance.onerror = finish;

      window.speechSynthesis.speak(utterance);
    },
    [settings, voices]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const startListening = useCallback(() => {
    setSpeechError(null);
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechError(
        'Browser speech recognition is unavailable here. Please use Chrome on Windows or Android, or type your command below.'
      );
      return;
    }

    stopSpeaking();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = settings.recognitionLang;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let finalCaptured = '';

      recognition.onstart = () => {
        setIsListening(true);
        setInterimTranscript('');
        setSpeechError(null);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalText += text;
          } else {
            interim += text;
          }
        }
        if (interim) {
          setInterimTranscript(interim.trim());
        }
        if (finalText.trim()) {
          finalCaptured = finalText.trim();
          setInterimTranscript(finalCaptured);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        setIsListening(false);
        setInterimTranscript('');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setSpeechError('Microphone permission was denied. Allow microphone access in Chrome settings to use voice commands.');
        } else if (event.error === 'no-speech') {
          setSpeechError('No speech detected. Tap Start Listening and speak clearly.');
        } else if (event.error !== 'aborted') {
          setSpeechError(`Voice recognition stopped (${event.error}). You can retry or type your command.`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        if (finalCaptured) {
          const captured = finalCaptured;
          finalCaptured = '';
          setInterimTranscript('');
          onFinalRef.current(captured);
        } else {
          setInterimTranscript('');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setSpeechError('Could not start microphone listening. Please check browser permissions or use text input.');
    }
  }, [settings.recognitionLang, stopSpeaking]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const activeVoice = pickPreferredFemaleVoice(voices, settings.selectedVoiceURI, settings.recognitionLang);

  return {
    recognitionSupported,
    synthesisSupported,
    isListening,
    isSpeaking,
    interimTranscript,
    speechError,
    clearSpeechError: () => setSpeechError(null),
    voices,
    activeVoice,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
