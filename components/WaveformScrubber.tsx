import React, { useRef, useEffect, useState } from 'react';

interface WaveformScrubberProps {
  buffer: AudioBuffer | null;
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
  color?: string;
}

const WaveformScrubber: React.FC<WaveformScrubberProps> = ({ 
  buffer, 
  currentTime, 
  duration, 
  onSeek,
  color = '#ff4655' 
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!buffer || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    
    // Clear
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(0, 0, width, height);

    // Draw Waveform
    // We can't draw every sample (too many). We chunk them.
    const data = buffer.getChannelData(0);
    const step = Math.ceil(data.length / width);
    const amp = height / 2;

    ctx.fillStyle = color;
    ctx.beginPath();
    
    for (let i = 0; i < width; i++) {
        let min = 1.0;
        let max = -1.0;
        
        // Find peak in chunk
        for (let j = 0; j < step; j++) {
            const datum = data[(i * step) + j];
            if (datum < min) min = datum;
            if (datum > max) max = datum;
        }
        
        // Draw vertical bar for this pixel
        // If silence (min > max), it's just a dot
        if (max < min) {
             ctx.fillRect(i, amp, 1, 1);
        } else {
             const y = (1 + min) * amp;
             const h = Math.max(1, (max - min) * amp);
             ctx.fillRect(i, y, 1, h);
        }
    }
  }, [buffer, color]);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const pct = Math.max(0, Math.min(1, x / rect.width));
      onSeek(pct * duration);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
      // Could add hover preview logic here if needed
      if (e.buttons === 1) { // Dragging
          handleClick(e);
      }
  };

  // Calculate Progress Position
  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div 
        ref={containerRef}
        className="relative w-full h-12 bg-black/40 border border-white/10 rounded cursor-pointer group overflow-hidden"
        onMouseDown={handleClick}
        onMouseMove={handleMouseMove}
    >
        {/* Waveform Canvas (Static) */}
        {buffer ? (
            <canvas 
                ref={canvasRef}
                width={800} // Internal resolution
                height={100} 
                className="absolute inset-0 w-full h-full opacity-60 group-hover:opacity-80 transition-opacity"
            />
        ) : (
            <div className="absolute inset-0 flex items-center justify-center text-[10px] text-val-gray/30">
                WAVEFORM UNAVAILABLE
            </div>
        )}

        {/* Progress Overlay (The "Played" part) */}
        <div 
            className="absolute top-0 left-0 h-full bg-white/10 pointer-events-none"
            style={{ width: `${progressPct}%` }}
        ></div>

        {/* Scrubber Head */}
        <div 
            className="absolute top-0 h-full w-0.5 bg-white shadow-[0_0_10px_rgba(255,255,255,0.8)] pointer-events-none transition-all duration-75"
            style={{ left: `${progressPct}%` }}
        >
            <div className="absolute -top-1 -left-1.5 w-3 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-white"></div>
        </div>
    </div>
  );
};

export default WaveformScrubber;