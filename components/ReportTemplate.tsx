import React from 'react';
import { SkinAnalysisResult, SubjectiveData } from '../types';

interface ReportTemplateProps {
  analysisResult: SkinAnalysisResult | null;
  subjectiveValues: SubjectiveData;
  visualizerImage: string | null;
}

// Static SVG Radar Chart for the report
// We use SVG here because it renders perfectly in html2canvas without needing a canvas context
const StaticRadar: React.FC<{ data: SubjectiveData }> = ({ data }) => {
    const size = 200;
    const cx = size / 2;
    const cy = size / 2;
    const r = 70;

    const points = [
        { val: (data.muffledCrisp + 5)/10, label: '清脆度' },
        { val: (data.looseTight + 5)/10, label: '紧实感' },
        { val: (data.plasticMetal + 5)/10, label: '金属度' },
        { val: (data.gentleAggressive + 5)/10, label: '侵略性' },
    ].map((d, i) => {
        const angle = (Math.PI * 2 * i) / 4 - Math.PI/2;
        const valR = Math.max(0.1, d.val) * r;
        return {
            x: cx + Math.cos(angle) * valR,
            y: cy + Math.sin(angle) * valR,
            lx: cx + Math.cos(angle) * (r + 25),
            ly: cy + Math.sin(angle) * (r + 25),
            label: d.label
        };
    });

    const pathData = points.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ') + " Z";

    return (
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            {/* Background Circles */}
            <circle cx={cx} cy={cy} r={r} fill="none" stroke="#ddd" strokeWidth="1" />
            <circle cx={cx} cy={cy} r={r*0.5} fill="none" stroke="#ddd" strokeWidth="1" />
            
            {/* Axis Lines */}
            <line x1={cx} y1={cy-r} x2={cx} y2={cy+r} stroke="#eee" strokeWidth="1" />
            <line x1={cx-r} y1={cy} x2={cx+r} y2={cy} stroke="#eee" strokeWidth="1" />

            {/* Shape */}
            <path d={pathData} fill="rgba(0, 240, 255, 0.2)" stroke="#00f0ff" strokeWidth="2" />

            {/* Labels */}
            {points.map((p, i) => (
                <text 
                    key={i} x={p.lx} y={p.ly} 
                    fill="#333" fontSize="12" fontWeight="bold" 
                    textAnchor="middle" dominantBaseline="middle"
                    fontFamily='"Noto Sans SC", sans-serif'
                >
                    {p.label}
                </text>
            ))}
        </svg>
    );
};

const ReportTemplate: React.FC<ReportTemplateProps> = ({ analysisResult, subjectiveValues, visualizerImage }) => {
  return (
    <div className="w-[210mm] min-h-[297mm] bg-white text-black font-sans p-[20mm] relative box-border overflow-hidden">
        {/* Background Watermark */}
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 -rotate-45 text-[100px] font-bold text-gray-100 whitespace-nowrap pointer-events-none z-0">
            机 密 文 件
        </div>
        
        {/* Decorative Header Bar */}
        <div className="absolute top-0 left-0 w-full h-3 bg-[#ff4655]"></div>

        {/* Header Content */}
        <div className="flex justify-between items-end border-b-2 border-[#ff4655] pb-4 mb-8 relative z-10">
            <div>
                <h1 className="text-4xl font-bold text-[#0f1923] tracking-wider mb-1">VALORANT LABS</h1>
                <p className="text-sm text-[#ff4655] font-mono tracking-widest">ACOUSTIC ANALYSIS REPORT // 音效分析简报</p>
            </div>
            <div className="text-right">
                <div className="bg-[#0f1923] text-white px-3 py-1 text-sm font-mono inline-block mb-1">TOP SECRET</div>
                <p className="text-xs text-gray-500 font-mono">GROUP 04 | {new Date().toLocaleDateString()}</p>
            </div>
        </div>

        {/* Main Content Grid */}
        <div className="relative z-10 flex flex-col gap-6">
            
            {/* Section 1: Target Identity */}
            <div className="flex gap-4 items-center bg-gray-50 p-4 border-l-4 border-[#0f1923]">
                <div className="w-3 h-3 bg-[#ff4655]"></div>
                <div className="flex-1">
                    <span className="text-xs text-gray-500 block font-mono uppercase tracking-widest">Target Identifier</span>
                    <span className="text-2xl font-bold text-[#0f1923]">{analysisResult?.skinName || "未命名目标"}</span>
                </div>
            </div>

            {/* Section 2: Visualizer Snapshot */}
            {visualizerImage && (
                <div>
                    <h3 className="text-sm font-bold text-[#0f1923] border-b border-gray-300 pb-1 mb-3 flex justify-between items-center">
                        <span>[FIG.1] SPECTRAL SIGNATURE (频谱特征)</span>
                        <span className="font-mono text-[10px] text-gray-400">FFT-4096 / LOG-SCALE</span>
                    </h3>
                    <div className="border border-gray-200 p-1 bg-black">
                        <img src={visualizerImage} alt="Spectrum" className="w-full h-auto object-contain max-h-[220px]" />
                    </div>
                </div>
            )}

            {/* Section 3: Analysis & Radar */}
            <div className="grid grid-cols-2 gap-8 mt-2">
                {/* Text Analysis */}
                <div className="col-span-1">
                    <h3 className="text-sm font-bold text-[#0f1923] border-b border-gray-300 pb-1 mb-3">[DATA] ACOUSTIC LAYERS</h3>
                    <div className="space-y-4">
                        {analysisResult?.elements.map((el, i) => (
                            <div key={i} className="text-xs">
                                <div className="flex justify-between font-bold text-[#0f1923] mb-0.5">
                                    <span>{el.name}</span>
                                    <span className="text-[#ff4655] font-mono">{el.frequency}</span>
                                </div>
                                <p className="text-gray-600 leading-snug">{el.description}</p>
                            </div>
                        ))}
                        {!analysisResult && <p className="text-xs text-gray-400 italic">No analysis data available.</p>}
                    </div>
                </div>

                {/* Radar Chart */}
                <div className="col-span-1 flex flex-col items-center justify-start">
                    <h3 className="text-sm font-bold text-[#0f1923] border-b border-gray-300 pb-1 mb-3 w-full">[FIG.2] SUBJECTIVE PROFILE</h3>
                    <div className="my-2">
                        <StaticRadar data={subjectiveValues} />
                    </div>
                    {/* Data Table */}
                    <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-[10px] font-mono text-gray-500 w-full mt-2 bg-gray-50 p-2 rounded">
                        <div className="flex justify-between"><span>CRISP:</span> <b>{subjectiveValues.muffledCrisp}</b></div>
                        <div className="flex justify-between"><span>TIGHT:</span> <b>{subjectiveValues.looseTight}</b></div>
                        <div className="flex justify-between"><span>METAL:</span> <b>{subjectiveValues.plasticMetal}</b></div>
                        <div className="flex justify-between"><span>AGGRO:</span> <b>{subjectiveValues.gentleAggressive}</b></div>
                    </div>
                </div>
            </div>

            {/* Section 4: Subjective Text */}
            <div className="bg-gray-50 p-6 border border-gray-200 relative mt-4">
                 <div className="absolute top-0 left-0 bg-[#ff4655] text-white text-[10px] px-2 py-0.5 font-mono tracking-widest">EVALUATION LOG</div>
                 <p className="text-sm text-gray-800 leading-relaxed text-justify mt-2 indent-8 font-sans">
                    {analysisResult?.subjectiveFeel || "暂无主观评价内容。"}
                 </p>
            </div>

        </div>

        {/* Footer */}
        <div className="absolute bottom-[15mm] left-[20mm] right-[20mm] border-t border-gray-300 pt-2 flex justify-between items-center text-[10px] text-gray-400 font-mono">
            <span>GENERATED BY VALORANT AUDIO LAB</span>
            <span>CONFIDENTIAL // DO NOT DISTRIBUTE</span>
        </div>
    </div>
  );
};

export default ReportTemplate;