import React, { useState, useEffect, useRef } from 'react';
import { analyzeSkinSound } from '../services/geminiService';
import { SkinAnalysisResult, AnalysisStatus, SubjectiveData } from '../types';
import SubjectiveSliders from './SubjectiveSliders';

const SKIN_SUGGESTIONS = [
  "盖亚的复仇", "掠夺印象", "紫金狂潮", "异星霸主", "离子", 
  "奇点", "这里的黎明 (781-A协议)", "边陲纪元", "混沌序幕", 
  "弃王遗思", "侦查行动", "RGX 11z Pro", "虚无时界", "至尊龙炎", 
  "光哨", "破败军团", "冠军 2021", "冠军 2022", "冠军 2023",
  "电幻普普", "起源", "深度冻结", "稀土金属", "樱花", "黑波"
];

interface AnalysisPanelProps {
    analysisResult: SkinAnalysisResult | null;
    setAnalysisResult: (result: SkinAnalysisResult | null) => void;
    subjectiveValues: SubjectiveData;
    setSubjectiveValues: (data: SubjectiveData) => void;
}

const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ 
    analysisResult, 
    setAnalysisResult, 
    subjectiveValues, 
    setSubjectiveValues 
}) => {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<AnalysisStatus>(AnalysisStatus.IDLE);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    if (val.trim()) {
      setSuggestions(SKIN_SUGGESTIONS.filter(skin => skin.toLowerCase().includes(val.toLowerCase())));
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };

  const handleAnalyze = async () => {
    if (!query.trim()) return;
    setStatus(AnalysisStatus.ANALYZING);
    setShowSuggestions(false);
    try {
      const data = await analyzeSkinSound(query);
      setAnalysisResult(data);
      setStatus(AnalysisStatus.COMPLETED);
    } catch (e) {
      console.error(e);
      setStatus(AnalysisStatus.ERROR);
    }
  };

  const copyReport = () => {
      if (!analysisResult) return;
      const report = `【无畏契约音效报告】${analysisResult.skinName}\n${analysisResult.subjectiveFeel}`;
      navigator.clipboard.writeText(report);
      alert("已复制");
  };

  // --- REFACTOR: Use Grid Layout for Strict Vertical Partitioning ---
  // grid-rows-[auto_1fr_auto]:
  // 1. auto: Header takes natural height
  // 2. 1fr: Results take REMAINING space (and scroll internally)
  // 3. auto: Sliders take natural height at bottom (never compressed)
  return (
    <div className="h-full bg-val-dark/90 backdrop-blur-sm border border-white/10 rounded-sm shadow-xl relative overflow-hidden grid grid-rows-[auto_1fr_auto]">
      
      {/* 1. TOP HEADER (Auto Height) */}
      <div className="p-5 pb-2 z-20 bg-val-dark/95 border-b border-white/5">
        <h2 className="text-xl font-bold font-sans text-white mb-4 flex items-center tracking-wider">
            <span className="w-1 h-6 bg-val-red mr-3 shadow-[0_0_8px_rgba(255,70,85,0.6)]"></span>
            智能声学分析终端
        </h2>

        <div className="relative" ref={wrapperRef}>
            <label className="block text-[10px] font-mono text-val-cyan/80 mb-1 tracking-widest uppercase">Target Identifier</label>
            <div className="flex gap-0 shadow-lg">
                <input
                    type="text"
                    value={query}
                    onChange={handleInputChange}
                    placeholder="输入皮肤名称..."
                    className="flex-1 bg-black/40 border-y border-l border-white/10 text-white px-4 py-2 focus:border-val-cyan focus:outline-none text-sm"
                />
                <button
                    onClick={handleAnalyze}
                    disabled={status === AnalysisStatus.ANALYZING || !query}
                    className={`px-4 py-2 font-bold text-xs tracking-wider border-y border-r border-white/10 ${status === AnalysisStatus.ANALYZING ? 'bg-gray-800 text-gray-500' : 'bg-val-red text-white hover:bg-white hover:text-black'}`}
                >
                    {status === AnalysisStatus.ANALYZING ? '...' : 'ANALYZE'}
                </button>
            </div>
            {showSuggestions && suggestions.length > 0 && (
                <ul className="absolute z-50 w-full bg-[#1a2733] border border-val-cyan/30 mt-1 max-h-32 overflow-y-auto shadow-2xl">
                    {suggestions.map((s, i) => (
                        <li key={i} onClick={() => { setQuery(s); setShowSuggestions(false); }} className="px-4 py-2 text-xs hover:bg-val-cyan hover:text-black cursor-pointer">{s}</li>
                    ))}
                </ul>
            )}
        </div>
      </div>

      {/* 2. MIDDLE CONTENT (1fr - Fills Space - Scrolls Internally) */}
      <div className="min-h-0 overflow-y-auto custom-scrollbar p-5 pt-2 bg-black/10">
        
        {status === AnalysisStatus.IDLE && (
            <div className="h-32 flex flex-col items-center justify-center text-val-gray/30 font-mono text-xs border border-dashed border-white/5 rounded mt-4">
                <span>Waiting for Input...</span>
            </div>
        )}

        {status === AnalysisStatus.ANALYZING && (
            <div className="h-32 flex flex-col items-center justify-center space-y-4 mt-4">
                <div className="w-8 h-8 border-2 border-t-val-cyan border-val-cyan/20 rounded-full animate-spin"></div>
                <span className="text-val-cyan text-xs font-mono animate-pulse">ANALYZING WAVEFORMS...</span>
            </div>
        )}

        {status === AnalysisStatus.ERROR && (
             <div className="p-3 border border-val-red/50 bg-val-red/10 text-val-red text-xs mt-4">[ERROR] Connection Failed.</div>
        )}

        {status === AnalysisStatus.COMPLETED && analysisResult && (
            <div className="space-y-5 animate-fadeIn mt-2 pb-4">
                <div className="flex justify-between items-end border-b border-white/10 pb-1">
                    <h1 className="text-lg font-bold text-white italic">{analysisResult.skinName}</h1>
                    <button onClick={copyReport} className="text-[10px] bg-white/5 px-2 py-1 rounded hover:bg-val-cyan hover:text-black transition-colors">COPY</button>
                </div>

                <div>
                    <h3 className="text-val-cyan/80 font-mono text-[10px] mb-2 uppercase tracking-widest">Acoustic Layers</h3>
                    <div className="grid gap-2">
                        {analysisResult.elements.map((el, i) => (
                            <div key={i} className="bg-black/20 p-2 border-l-2 border-val-cyan/50 hover:bg-black/40">
                                <div className="flex justify-between text-xs mb-1">
                                    <span className="font-medium text-white">{el.name}</span>
                                    <span className="text-[10px] text-val-cyan opacity-80">{el.frequency}</span>
                                </div>
                                <p className="text-[10px] text-val-gray/60">{el.description}</p>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="bg-white/5 p-3 rounded-sm border-l-2 border-val-red">
                    <h3 className="text-val-red font-mono text-[10px] mb-1 uppercase tracking-widest">Subjective Eval</h3>
                    <p className="text-xs text-val-gray leading-relaxed text-justify">{analysisResult.subjectiveFeel}</p>
                </div>

                {analysisResult.sources.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                        {analysisResult.sources.map((src, i) => (
                            <a key={i} href={src.uri} target="_blank" rel="noreferrer" className="text-[9px] bg-black/30 text-val-gray/50 px-2 py-1 rounded truncate max-w-[120px]">🔗 {src.title}</a>
                        ))}
                    </div>
                )}
            </div>
        )}
      </div>

      {/* 3. BOTTOM SLIDERS (Auto Height - Fixed) */}
      <div className="bg-[#0f1923] border-t border-val-cyan/20 p-4 shadow-[0_-5px_15px_rgba(0,0,0,0.5)] z-30">
           <SubjectiveSliders values={subjectiveValues} onChange={setSubjectiveValues} />
      </div>

    </div>
  );
};

export default AnalysisPanel;