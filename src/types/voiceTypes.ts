export type VoiceSettings = {
  enableVoiceInput: boolean;
  enableTextToSpeech: boolean;
  selectedLanguage: string;
  selectedVoice: string;
  speechRate: number;
  speechPitch: number;
  autoSpeakAssistantReplies: boolean;
  updatedAt: string;
};

export type VoiceInfo = {
  name: string;
  lang: string;
  default: boolean;
};

export const emptyVoiceSettings: VoiceSettings = {
  enableVoiceInput: false,
  enableTextToSpeech: false,
  selectedLanguage: "en-US",
  selectedVoice: "",
  speechRate: 1,
  speechPitch: 1,
  autoSpeakAssistantReplies: false,
  updatedAt: "0",
};

export type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onerror: ((event: { error?: string }) => void) | null;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export type SpeechRecognitionResultEventLike = {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
};
