import React, { useState, useRef } from 'react';
import Frequency3D from './components/Frequency3D';
import AnalysisPanel from './components/AnalysisPanel';
import Oscilloscope from './components/Oscilloscope';
import WaveformScrubber from './components/WaveformScrubber';
import ReportTemplate from './components/ReportTemplate'; // Import the new template
import { generateBriefingPDF } from './services/reportService';
import { SkinAnalysisResult, SubjectiveData } from './types';

type VisualizerMode = 'SPECTRUM' | 'SCOPE';

const App: React.FC = () => {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [visMode, setVisMode] = useState<VisualizerMode>('SPECTRUM');
  
  // Lifted State
  const [analysisResult, setAnalysisResult] = useState<SkinAnalysisResult | null>(null);
  const [subjectiveValues, setSubjectiveValues] = useState<SubjectiveData>({
    muffledCrisp: 0, looseTight: 0, plasticMetal: 0, gentleAggressive: 0
  });
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  
  // Capture state for the report
  const [visSnapshot, setVisSnapshot] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const visRef = useRef<HTMLDivElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const initAudioContext = () => {
    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass();
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 4096; 
      analyserRef.current.smoothingTimeConstant = 0.85;
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAudioFile(file);
      setIsPlaying(false);
      
      if (audioRef.current) {
        audioRef.current.src = URL.createObjectURL(file);
        audioRef.current.playbackRate = playbackRate;
      }
      try {
          const arrayBuffer = await file.arrayBuffer();
          const tempContext = new (window.AudioContext || (window as any).webkitAudioContext)();
          const decodedBuffer = await tempContext.decodeAudioData(arrayBuffer);
          setAudioBuffer(decodedBuffer);
          tempContext.close(); 
      } catch (err) { console.error(err); }
    }
  };

  const togglePlay = async () => {
    if (!audioRef.current || !audioFile) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      initAudioContext();
      if (audioContextRef.current?.state === 'suspended') await audioContextRef.current.resume();
      if (!sourceRef.current && audioContextRef.current && analyserRef.current) {
         sourceRef.current = audioContextRef.current.createMediaElementSource(audioRef.current);
         sourceRef.current.connect(analyserRef.current);
         analyserRef.current.connect(audioContextRef.current.destination);
      }
      audioRef.current.play();
      audioRef.current.playbackRate = playbackRate;
      setIsPlaying(true);
    }
  };

  const changeSpeed = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  const handleExportBriefing = async () => {
      // 1. Snapshot the visualizer (Canvas -> Image URL)
      let imageData = null;
      if (visRef.current) {
          const canvas = visRef.current.querySelector('canvas');
          if (canvas) imageData = canvas.toDataURL('image/png');
      }
      setVisSnapshot(imageData);

      // 2. Wait slightly for the ReportTemplate to re-render with the new image
      // Then trigger the PDF generation
      setTimeout(() => {
          if (reportRef.current) {
              generateBriefingPDF(reportRef.current, analysisResult?.skinName || "REPORT");
          }
      }, 100);
  };

  return (
    <div className="h-screen bg-[#0f1923] text-white font-sans flex flex-col overflow-hidden relative">
      
      {/* HIDDEN REPORT TEMPLATE (Rendered off-screen) */}
      <div className="fixed top-0 left-[-9999px] z-[-1]">
         <div ref={reportRef}>
            <ReportTemplate 
                analysisResult={analysisResult}
                subjectiveValues={subjectiveValues}
                visualizerImage={visSnapshot}
            />
         </div>
      </div>

      {/* Header */}
      <header className="h-14 border-b border-white/10 flex items-center justify-between px-6 bg-[#111] z-20 shrink-0">
        <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-val-red flex items-center justify-center font-bold">V</div>
            <h1 className="text-lg font-bold tracking-widest uppercase">VALORANT LABS</h1>
        </div>
        <div className="text-xs font-mono text-val-gray/50">GROUP 04 ASSIGNMENT</div>
      </header>

      {/* Main Grid */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 min-h-0 overflow-hidden">
        
        {/* LEFT (Visualizer) - 8 Cols */}
        <div className="lg:col-span-8 flex flex-col gap-4 min-h-0 overflow-y-auto custom-scrollbar">
            {/* Visualizer Container */}
            <div className="aspect-video relative bg-black border border-white/10 rounded overflow-hidden shrink-0">
                 <div className="absolute top-2 right-2 z-10 flex gap-1">
                    <button onClick={() => setVisMode('SPECTRUM')} className={`px-2 py-1 text-[10px] rounded ${visMode==='SPECTRUM'?'bg-val-cyan text-black':'bg-black text-white border'}`}>SPECTRUM</button>
                    <button onClick={() => setVisMode('SCOPE')} className={`px-2 py-1 text-[10px] rounded ${visMode==='SCOPE'?'bg-val-cyan text-black':'bg-black text-white border'}`}>SCOPE</button>
                 </div>
                 {visMode === 'SPECTRUM' ? 
                    <Frequency3D ref={visRef} analyser={analyserRef.current} isPlaying={isPlaying} /> : 
                    <Oscilloscope analyser={analyserRef.current} isPlaying={isPlaying} />
                 }
            </div>

            {/* Controls */}
            <div className="bg-[#111] p-4 border border-white/10 rounded shrink-0">
                <div className="flex gap-4 items-center mb-4">
                     <label className="bg-white/10 hover:bg-white/20 px-4 py-2 rounded cursor-pointer text-xs font-bold border border-white/10">
                        LOAD AUDIO
                        <input type="file" accept="audio/*" onChange={handleFileChange} className="hidden" />
                    </label>
                    <div className="flex-1">
                        <WaveformScrubber buffer={audioBuffer} currentTime={currentTime} duration={duration} onSeek={(t) => { if(audioRef.current) { audioRef.current.currentTime = t; setCurrentTime(t); } }} />
                    </div>
                </div>
                <div className="flex gap-4 items-center">
                    {/* Play/Pause */}
                    <button onClick={togglePlay} disabled={!audioFile} className={`w-10 h-10 flex items-center justify-center border rounded ${isPlaying ? 'bg-val-cyan text-black border-val-cyan' : 'border-white/20 hover:bg-white/10'}`}>
                        {isPlaying ? '||' : '▶'}
                    </button>
                    
                    {/* Speed Controls (RESTORED) */}
                    <div className="flex gap-1 bg-black/30 p-1 rounded border border-white/5">
                        {[0.25, 0.5, 1.0].map(rate => (
                            <button 
                                key={rate} 
                                onClick={() => changeSpeed(rate)}
                                className={`px-2 py-1 text-[10px] rounded border ${playbackRate === rate ? 'bg-val-red text-white border-val-red' : 'border-transparent text-gray-400 hover:text-white'}`}
                            >
                                {rate}x
                            </button>
                        ))}
                    </div>

                    <div className="text-xs font-mono text-val-gray">
                        {Math.floor(currentTime)}s / {Math.floor(duration)}s
                    </div>
                    <div className="flex-1"></div>
                    <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => { const v=parseFloat(e.target.value); setVolume(v); if(audioRef.current) audioRef.current.volume = v; }} className="w-24 accent-val-cyan" />
                </div>
            </div>
        </div>

        {/* RIGHT (Analysis) - 4 Cols - STRICT HEIGHT */}
        <div className="lg:col-span-4 h-full min-h-0">
            <AnalysisPanel 
                analysisResult={analysisResult} 
                setAnalysisResult={setAnalysisResult}
                subjectiveValues={subjectiveValues}
                setSubjectiveValues={setSubjectiveValues}
            />
        </div>

      </main>

      <footer className="h-10 bg-[#0a0a0a] border-t border-white/10 flex items-center justify-between px-6 shrink-0 z-50">
           <span className="text-[10px] text-gray-500 font-mono">SYSTEM READY</span>
           <button onClick={handleExportBriefing} className="text-xs bg-val-red px-3 py-1 text-white font-bold hover:bg-white hover:text-black transition-colors">EXPORT PDF</button>
      </footer>

      <audio ref={audioRef} onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)} onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)} onEnded={() => setIsPlaying(false)} className="hidden" />
    </div>
  );
};

export default App;