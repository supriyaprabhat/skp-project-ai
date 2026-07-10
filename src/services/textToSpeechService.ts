import type { VoiceInfo, VoiceSettings } from "../types/voiceTypes";

export function isTextToSpeechAvailable() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function availableVoices(): VoiceInfo[] {
  if (!isTextToSpeechAvailable()) {
    return [];
  }
  return window.speechSynthesis.getVoices().map((voice) => ({
    name: voice.name,
    lang: voice.lang,
    default: voice.default,
  }));
}

export function speakText(text: string, settings: VoiceSettings) {
  if (!isTextToSpeechAvailable()) {
    throw new Error("Text-to-speech is not available on this system.");
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = settings.selectedLanguage;
  utterance.rate = settings.speechRate;
  utterance.pitch = settings.speechPitch;
  const voice = window.speechSynthesis
    .getVoices()
    .find((item) => item.name === settings.selectedVoice);
  if (voice) {
    utterance.voice = voice;
  }
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking() {
  if (isTextToSpeechAvailable()) {
    window.speechSynthesis.cancel();
  }
}
