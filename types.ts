export interface SoundElement {
  name: string;      // e.g. "Crystal Chime"
  frequency: string; // e.g. "High (2kHz-4kHz)"
  description?: string;
}

export interface SkinAnalysisResult {
  skinName: string;
  elements: SoundElement[];
  subjectiveFeel: string; // Summary analysis
  sources: { title: string; uri: string }[];
}

export interface SubjectiveData {
  muffledCrisp: number;   // -5 to 5
  looseTight: number;     // -5 to 5
  plasticMetal: number;   // -5 to 5
  gentleAggressive: number; // -5 to 5
}

export enum AnalysisStatus {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}