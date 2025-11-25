import React, { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';

interface Frequency3DProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
}

const Frequency3D = forwardRef<HTMLDivElement, Frequency3DProps>(({ analyser, isPlaying }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const historyRef = useRef<Uint8Array[]>([]);
  
  // Camera State for pseudo-3D projection
  const cameraRef = useRef({ 
    pitch: 0.6, // Tilt
    yaw: 0,     // Rotation
    zoom: 1.0   // Scale
  });
  const isDragging = useRef(false);
  const lastMousePos = useRef({ x: 0, y: 0 });

  const MAX_HISTORY = 40; // Number of lines in depth
  const RESOLUTION = 64;  // Points per line
  const GRID_DEPTH = 600;

  // Expose container to parent for PDF capture
  useImperativeHandle(ref, () => containerRef.current as HTMLDivElement);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle High DPI rendering
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    let animationId: number;

    const render = () => {
      // 1. Audio Data Processing
      if (analyser) {
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyser.getByteFrequencyData(dataArray);
        
        // Downsample to RESOLUTION with Logarithmic distribution
        const displayData = new Uint8Array(RESOLUTION);
        for (let i = 0; i < RESOLUTION; i++) {
            const t = i / (RESOLUTION - 1);
            // Log scale mapping: Focus detail on lower end
            // 1 to bufferLength * 0.8
            const minIdx = 1;
            const maxIdx = bufferLength * 0.75;
            const rawIdx = Math.floor(minIdx * Math.pow(maxIdx / minIdx, t));
            
            displayData[i] = dataArray[rawIdx] || 0;
        }

        historyRef.current.unshift(displayData);
        if (historyRef.current.length > MAX_HISTORY) {
            historyRef.current.pop();
        }
      }

      // 2. Clear Canvas
      const w = rect.width;
      const h = rect.height;
      ctx.fillStyle = '#0f1923';
      ctx.fillRect(0, 0, w, h);

      // 3. 3D Projection Engine
      const cx = w / 2;
      const cy = h / 2 + 60; // Horizon offset
      const fov = 700 * cameraRef.current.zoom;

      const project = (x: number, y: number, z: number) => {
          // Rotate Yaw
          const cosY = Math.cos(cameraRef.current.yaw);
          const sinY = Math.sin(cameraRef.current.yaw);
          const x1 = x * cosY - z * sinY;
          const z1 = x * sinY + z * cosY;

          // Rotate Pitch
          const cosP = Math.cos(cameraRef.current.pitch);
          const sinP = Math.sin(cameraRef.current.pitch);
          const y2 = y * cosP - z1 * sinP;
          const z2 = y * sinP + z1 * cosP;

          // Perspective
          const depth = z2 + 400; // Camera distance
          if (depth < 1) return { x: 0, y: 0, scale: 0, visible: false };
          
          const scale = fov / depth;
          return {
              x: x1 * scale + cx,
              y: y2 * scale + cy,
              scale: scale,
              visible: true
          };
      };

      // 4. Draw Floor Grid & Labels
      const drawGrid = () => {
          ctx.strokeStyle = 'rgba(0, 240, 255, 0.1)';
          ctx.lineWidth = 1;
          ctx.fillStyle = 'rgba(0, 240, 255, 0.6)';
          ctx.font = '10px "Share Tech Mono"';
          ctx.textAlign = 'center';

          // Frequency Markers (X axis)
          const markers = [
            { t: '60Hz', x: -20 },
            { t: '250Hz', x: -12 },
            { t: '1k', x: 0 },
            { t: '4k', x: 10 },
            { t: '16k', x: 20 }
          ];

          ctx.beginPath();
          markers.forEach(m => {
             // Grid Line
             const pStart = project(m.x * 12, 10, -50);
             const pEnd = project(m.x * 12, 10, GRID_DEPTH);
             if (pStart.visible && pEnd.visible) {
                 ctx.moveTo(pStart.x, pStart.y);
                 ctx.lineTo(pEnd.x, pEnd.y);
             }

             // Label
             const pLabel = project(m.x * 12, 25, -70);
             if (pLabel.visible) {
                 ctx.fillText(m.t, pLabel.x, pLabel.y);
             }
          });
          ctx.stroke();
      };
      drawGrid();

      // 5. Draw Waterfall Lines
      // Iterate back to front for correct occlusion (Painter's algorithm)
      for (let i = historyRef.current.length - 1; i >= 0; i--) {
          const data = historyRef.current[i];
          const z = i * 15; // Z spacing
          
          ctx.beginPath();
          let first = true;
          
          for (let j = 0; j < RESOLUTION; j++) {
              const val = data[j];
              // Map index to X roughly -20 to 20 range scale
              const xWorld = (j - RESOLUTION/2) * (40*12 / RESOLUTION);
              const yWorld = -val * 0.8; // Amplitude to Height

              const p = project(xWorld, yWorld, z);
              
              if (p.visible) {
                  if (first) {
                      ctx.moveTo(p.x, p.y);
                      first = false;
                  } else {
                      ctx.lineTo(p.x, p.y);
                  }
              }
          }

          // Styling based on depth and amplitude
          const opacity = Math.max(0, 1 - (i / MAX_HISTORY));
          
          // Color Gradient: Old=Blue, New=Cyan/White
          const r = 0;
          const g = Math.floor(240 * opacity + (i===0 ? 15 : 0));
          const b = 255;
          
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${opacity})`;
          ctx.lineWidth = i === 0 ? 2 : 1;
          
          // Glow for the front line
          if (i === 0) {
              ctx.shadowBlur = 15;
              ctx.shadowColor = '#00f0ff';
          } else {
              ctx.shadowBlur = 0;
          }

          ctx.stroke();
      }

      animationId = requestAnimationFrame(render);
    };
    render();

    return () => cancelAnimationFrame(animationId);
  }, [analyser]);

  // Interaction Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
      isDragging.current = true;
      lastMousePos.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
      if (!isDragging.current) return;
      
      const deltaX = e.clientX - lastMousePos.current.x;
      const deltaY = e.clientY - lastMousePos.current.y;
      
      // Yaw (Left/Right)
      cameraRef.current.yaw += deltaX * 0.005;
      
      // Pitch (Up/Down) - Clamped
      cameraRef.current.pitch += deltaY * 0.005;
      cameraRef.current.pitch = Math.max(0.2, Math.min(Math.PI / 2.5, cameraRef.current.pitch));

      lastMousePos.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = () => {
      isDragging.current = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
      e.preventDefault();
      const s = 0.001;
      cameraRef.current.zoom += e.deltaY * -s;
      cameraRef.current.zoom = Math.max(0.5, Math.min(2.5, cameraRef.current.zoom));
  };

  return (
    <div 
        ref={containerRef} 
        className="relative w-full h-full border border-val-cyan/30 bg-black/50 overflow-hidden rounded-sm cursor-move"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
    >
        <div className="absolute top-2 left-2 text-xs font-mono text-val-cyan opacity-70 z-10 bg-black/50 px-2 py-1 pointer-events-none select-none border-l-2 border-val-cyan">
            SPECTRAL HOLOGRAPH // 全息频谱视图
        </div>
        
        <canvas 
            ref={canvasRef} 
            className="w-full h-full block"
        />
        
        <div className="absolute bottom-2 right-2 text-[9px] font-mono text-white/30 pointer-events-none select-none">
            INTERACTIVE: DRAG TO ROTATE // SCROLL TO ZOOM
        </div>
    </div>
  );
});

export default Frequency3D;