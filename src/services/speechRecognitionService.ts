import type { SpeechRecognitionLike } from "../types/voiceTypes";

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export function isSpeechRecognitionAvailable() {
  return Boolean(getSpeechRecognitionConstructor());
}

export function createSpeechRecognition(language: string) {
  const Recognition = getSpeechRecognitionConstructor();
  if (!Recognition) {
    throw new Error("Speech recognition is not available on this system.");
  }

  const recognition = new Recognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = language;
  return recognition;
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  const target = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return target.SpeechRecognition ?? target.webkitSpeechRecognition ?? null;
}
