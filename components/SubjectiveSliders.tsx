import React, { useState, useRef, useEffect } from 'react';
import { SubjectiveData } from '../types';

interface SliderProps {
  labelLeft: string;
  labelRight: string;
  value: number;
  onChange: (val: number) => void;
}

// --- GLOBAL AUDIO CONTEXT (SINGLETON) ---
// 关键修复：将 AudioContext 移出组件，变为全局变量。
// 无论组件渲染多少次，永远只创建一个 AudioContext，彻底解决音频卡死问题。
let uiAudioCtx: AudioContext | null = null;

const playUiClick = () => {
    try {
        if (!uiAudioCtx) {
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            uiAudioCtx = new AudioContextClass();
        }
        if (uiAudioCtx.state === 'suspended') {
            uiAudioCtx.resume();
        }

        const osc = uiAudioCtx.createOscillator();
        const gain = uiAudioCtx.createGain();

        // 机械点击声参数
        osc.type = 'square';
        osc.frequency.setValueAtTime(800, uiAudioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, uiAudioCtx.currentTime + 0.05);

        gain.gain.setValueAtTime(0.05, uiAudioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, uiAudioCtx.currentTime + 0.05);

        osc.connect(gain);
        gain.connect(uiAudioCtx.destination);

        osc.start();
        osc.stop(uiAudioCtx.currentTime + 0.06);
    } catch (e) {
        // 忽略音频错误，防止阻塞主程序
        console.warn("UI Audio Error", e);
    }
};

const SciFiSlider: React.FC<SliderProps> = ({ labelLeft, labelRight, value, onChange }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const lastPlayedValue = useRef(value);

  // 计算滑块位置百分比
  const percentage = ((value + 5) / 10) * 100;

  const handleInteraction = (clientX: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    
    // 映射 0-width 到 -5 到 +5
    const rawVal = (x / rect.width) * 10 - 5;
    const roundedVal = Math.round(rawVal);
    
    // 只有数值变化时才播放音效
    if (roundedVal !== lastPlayedValue.current) {
        playUiClick();
        lastPlayedValue.current = roundedVal;
    }
    
    onChange(roundedVal);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    handleInteraction(e.clientX);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) handleInteraction(e.clientX);
    };
    const handleMouseUp = () => setIsDragging(false);

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  const activeColor = value === 0 ? 'text-val-gray' : (value > 0 ? 'text-val-cyan' : 'text-val-red');
  const glowColor = value === 0 ? 'rgba(255,255,255,0.5)' : (value > 0 ? 'rgba(0,240,255,0.6)' : 'rgba(255,70,85,0.6)');

  return (
    <div className="mb-3 select-none group">
      <div className="flex justify-between text-[9px] font-mono mb-1 uppercase tracking-wider text-val-gray/60">
        <span className={value < 0 ? 'text-val-red font-bold' : ''}>{labelLeft}</span>
        <span className={value > 0 ? 'text-val-cyan font-bold' : ''}>{labelRight}</span>
      </div>
      <div className="flex items-center gap-3">
        <div 
            ref={trackRef} 
            className="relative flex-1 h-4 cursor-pointer flex items-center" 
            onMouseDown={handleMouseDown}
        >
            {/* 轨道 */}
            <div className="absolute w-full h-1 bg-[#0f1923] border border-white/10 rounded-full overflow-hidden">
                <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-white/20 transform -translate-x-1/2"></div>
            </div>
            {/* 填充条 */}
            <div 
                className={`absolute h-0.5 top-1/2 transform -translate-y-1/2 transition-all duration-75 pointer-events-none ${value > 0 ? 'bg-val-cyan' : 'bg-val-red'}`}
                style={{ left: value >= 0 ? '50%' : `${percentage}%`, width: `${Math.abs(value) * 10}%`, boxShadow: `0 0 8px ${glowColor}` }}
            ></div>
            {/* 滑块头部 */}
            <div 
                className="absolute top-1/2 transform -translate-y-1/2 -translate-x-1/2 w-3 h-3 border transition-all duration-75 flex items-center justify-center bg-[#0f1923] z-10 hover:scale-110"
                style={{ left: `${percentage}%`, borderColor: value === 0 ? '#ece8e1' : (value > 0 ? '#00f0ff' : '#ff4655') }}
            ></div>
        </div>
        {/* 数值显示 */}
        <div className={`w-6 text-right font-mono font-bold text-xs ${activeColor}`}>
            {value > 0 ? `+${value}` : value}
        </div>
      </div>
    </div>
  );
};

// --- RADAR CHART (雷达图) ---
const RadarChart: React.FC<{ data: SubjectiveData }> = ({ data }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if(!canvas) return;
        const ctx = canvas.getContext('2d');
        if(!ctx) return;

        // 设置高分屏清晰度
        const dpr = window.devicePixelRatio || 1;
        const size = 240;
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        ctx.scale(dpr, dpr);
        canvas.style.width = `${size}px`;
        canvas.style.height = `${size}px`;

        ctx.clearRect(0,0, size, size);
        
        const cx = size / 2;
        const cy = size / 2;
        // 减小半径，留出更多空间给中文标签，防止被切掉
        const radius = (size / 2) - 45; 

        // 映射数据轴
        const axes = [
            { val: (data.muffledCrisp + 5)/10, label: '清脆度' },
            { val: (data.looseTight + 5)/10, label: '紧实感' },
            { val: (data.plasticMetal + 5)/10, label: '金属度' },
            { val: (data.gentleAggressive + 5)/10, label: '侵略性' },
        ];

        // 绘制网格
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 1;
        for(let r=0.25; r<=1; r+=0.25) {
            ctx.beginPath();
            for(let i=0; i<4; i++) {
                const angle = (Math.PI * 2 * i) / 4 - Math.PI/2;
                const x = cx + Math.cos(angle) * (radius * r);
                const y = cy + Math.sin(angle) * (radius * r);
                if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
            }
            ctx.closePath();
            ctx.stroke();
        }

        // 绘制轴线
        ctx.beginPath();
        for(let i=0; i<4; i++) {
            const angle = (Math.PI * 2 * i) / 4 - Math.PI/2;
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
        }
        ctx.stroke();

        // 绘制数据区域
        ctx.fillStyle = 'rgba(0, 240, 255, 0.2)';
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        axes.forEach((axis, i) => {
            const angle = (Math.PI * 2 * i) / 4 - Math.PI/2;
            const r = Math.max(0.1, axis.val) * radius; 
            const x = cx + Math.cos(angle) * r;
            const y = cy + Math.sin(angle) * r;
            if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 绘制标签
        ctx.fillStyle = '#ece8e1';
        ctx.font = 'bold 12px "Noto Sans SC", sans-serif'; 
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        axes.forEach((axis, i) => {
             const angle = (Math.PI * 2 * i) / 4 - Math.PI/2;
             const labelRadius = radius + 25; // 标签距离中心更远
             const x = cx + Math.cos(angle) * labelRadius;
             const y = cy + Math.sin(angle) * labelRadius;
             ctx.fillText(axis.label, x, y);
        });

    }, [data]);

    return (
        <div className="w-full flex justify-center py-2 bg-black/20 mt-2 border-t border-white/5 rounded">
             <canvas ref={canvasRef} className="block" />
        </div>
    )
}

interface SubjectiveSlidersProps {
    values: SubjectiveData;
    onChange: (data: SubjectiveData) => void;
}

const SubjectiveSliders: React.FC<SubjectiveSlidersProps> = ({ values, onChange }) => {
  return (
    <div className="bg-black/20 border border-white/5 p-4 rounded-sm mt-0 relative overflow-hidden flex flex-col gap-2">
      <div className="absolute top-0 right-0 p-1 flex gap-1">
           <div className="w-1 h-1 bg-val-cyan/30"></div>
           <div className="w-1 h-1 bg-val-cyan/30"></div>
      </div>

      <h3 className="text-val-cyan/80 font-mono text-[10px] uppercase tracking-widest flex items-center gap-2 border-b border-white/5 pb-2">
        <div className="w-1 h-1 bg-val-cyan rounded-full animate-pulse"></div>
        User Evaluation // 主观评测
      </h3>

      <div className="flex flex-col gap-1">
        <SciFiSlider labelLeft="闷 (Muffled)" labelRight="脆 (Crisp)" value={values.muffledCrisp} onChange={(v) => onChange({ ...values, muffledCrisp: v })} />
        <SciFiSlider labelLeft="松散 (Loose)" labelRight="紧实 (Tight)" value={values.looseTight} onChange={(v) => onChange({ ...values, looseTight: v })} />
        <SciFiSlider labelLeft="塑料 (Plastic)" labelRight="金属 (Metal)" value={values.plasticMetal} onChange={(v) => onChange({ ...values, plasticMetal: v })} />
        <SciFiSlider labelLeft="温和 (Gentle)" labelRight="侵略 (Aggro)" value={values.gentleAggressive} onChange={(v) => onChange({ ...values, gentleAggressive: v })} />
      </div>
      
      <div className="relative mt-1">
          <div className="absolute top-1 left-1 text-[8px] font-mono text-val-gray/40">RADAR_VISUALIZATION</div>
          <RadarChart data={values} />
      </div>
    </div>
  );
};

export default SubjectiveSliders;