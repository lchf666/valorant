import React, { useEffect, useRef } from 'react';

interface OscilloscopeProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
}

const Oscilloscope: React.FC<OscilloscopeProps> = ({ analyser, isPlaying }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    if (!analyser || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Use a larger buffer for time domain to see more waveform
    // FFT size for time domain data determines window size
    analyser.fftSize = 2048; 
    const bufferLength = analyser.fftSize;
    const dataArray = new Uint8Array(bufferLength);

    const render = () => {
      analyser.getByteTimeDomainData(dataArray);

      // Clear
      ctx.fillStyle = '#0f1923';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid
      drawGrid(ctx, canvas.width, canvas.height);

      // Draw Waveform
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#00f0ff'; // Val Cyan
      ctx.beginPath();

      const sliceWidth = canvas.width / bufferLength;
      let x = 0;

      // Calculate RMS for VU Meter effect (simple approximation)
      let sumSquares = 0;

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0; // 128 is zero crossing
        const y = (v * canvas.height) / 2;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }

        const normalized = (dataArray[i] - 128) / 128;
        sumSquares += normalized * normalized;

        x += sliceWidth;
      }

      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();

      // Draw VU Meter Bars based on RMS
      const rms = Math.sqrt(sumSquares / bufferLength);
      drawVUMeter(ctx, canvas.width, canvas.height, rms);

      if (isPlaying) {
        animationRef.current = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [analyser, isPlaying]);

  const drawGrid = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    
    // Horizontal center line
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);

    // Vertical lines
    for(let i=1; i<10; i++) {
        const x = (w / 10) * i;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
    }
    ctx.stroke();
  };

  const drawVUMeter = (ctx: CanvasRenderingContext2D, w: number, h: number, level: number) => {
      // Level is roughly 0 to 0.5 for normal audio
      const gain = 2.5; // Visual gain
      const pct = Math.min(1, level * gain);
      
      const barWidth = 20;
      const barHeight = h * 0.6;
      const x = w - 40;
      const y = (h - barHeight) / 2;

      // Background
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x, y, barWidth, barHeight);

      // Fill
      const fillHeight = barHeight * pct;
      
      // Gradient
      const grad = ctx.createLinearGradient(x, y + barHeight, x, y);
      grad.addColorStop(0, '#00f0ff');
      grad.addColorStop(0.7, '#ffff00');
      grad.addColorStop(1, '#ff4655');

      ctx.fillStyle = grad;
      ctx.fillRect(x, y + barHeight - fillHeight, barWidth, fillHeight);
      
      // Label
      ctx.fillStyle = '#fff';
      ctx.font = '10px monospace';
      ctx.fillText('dB', x + 2, y + barHeight + 12);
  };

  return (
    <div className="relative w-full h-full border border-val-cyan/30 bg-black/50 overflow-hidden rounded-sm">
        <div className="absolute top-2 left-2 text-xs font-mono text-val-cyan opacity-70 z-10 bg-black/50 px-2 py-1 pointer-events-none">
            OSCILLOSCOPE // 时域示波器
        </div>
        <canvas 
            ref={canvasRef} 
            width={1024} 
            height={512} 
            className="w-full h-full"
        />
    </div>
  );
};

export default Oscilloscope;