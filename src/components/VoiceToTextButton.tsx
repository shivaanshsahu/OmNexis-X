import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => SpeechRecognitionInstance;

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface VoiceToTextButtonProps {
  onTranscript: (finalText: string) => void;
  label?: string;
}

export function VoiceToTextButton({ onTranscript, label = 'Voice to Text' }: VoiceToTextButtonProps) {
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState('en-IN');
  const [interim, setInterim] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const supported = Boolean(getSpeechCtor());

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const toggleListening = () => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setNotice('Voice dictation requires Chrome, Edge, or a SpeechRecognition-compatible browser.');
      return;
    }

    if (listening) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      setInterim('');
      return;
    }

    setNotice(null);
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = lang;

    rec.onresult = (event) => {
      let interimBuf = '';
      let finalBuf = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = res[0]?.transcript ?? '';
        if (res.isFinal) finalBuf += txt + ' ';
        else interimBuf += txt;
      }
      setInterim(interimBuf.trim());
      if (finalBuf.trim()) onTranscript(finalBuf.trim());
    };

    rec.onerror = (ev) => {
      setNotice(`Microphone error: ${ev.error}. Ensure microphone permission is allowed.`);
      setListening(false);
      setInterim('');
    };

    rec.onend = () => {
      setListening(false);
      setInterim('');
    };

    try {
      recRef.current = rec;
      rec.start();
      setListening(true);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to start voice recognition.');
      setListening(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={toggleListening}
          disabled={!supported}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
            listening
              ? 'border-[#FF5B6E]/60 bg-[#FF5B6E]/20 text-[#FF8C9A] shadow-[0_0_16px_rgba(255,91,110,0.35)]'
              : 'border-[#00D5FF]/40 bg-[#00D5FF]/12 text-[#4CE1FF] hover:bg-[#00D5FF]/22'
          }`}
        >
          {listening ? <MicOff className="h-3.5 w-3.5 animate-pulse" /> : <Mic className="h-3.5 w-3.5" />}
          {listening ? 'Stop Listening...' : label}
        </button>

        {supported && (
          <select
            value={lang}
            disabled={listening}
            onChange={(e) => setLang(e.target.value)}
            aria-label="Dictation language"
            className="rounded-full border border-white/15 bg-[#080F1F]/80 px-2.5 py-1 font-mono text-[10px] text-[#C6D3EA] outline-none"
          >
            <option value="en-IN">en-IN</option>
            <option value="en-US">en-US</option>
            <option value="hi-IN">hi-IN</option>
            <option value="mr-IN">mr-IN</option>
          </select>
        )}
      </div>

      {interim && (
        <p className="rounded-xl border border-[#00D5FF]/25 bg-[#00D5FF]/8 px-2.5 py-1 text-[11px] italic text-[#9CEBFF]">
          Hearing: “{interim}”
        </p>
      )}
      {!supported && (
        <p className="text-[10px] text-[#FFB547]">
          Web Speech API unavailable in this browser — please type directly or switch to Chrome/Edge.
        </p>
      )}
      {notice && <p className="text-[10px] text-[#FFB547]">{notice}</p>}
    </div>
  );
}
