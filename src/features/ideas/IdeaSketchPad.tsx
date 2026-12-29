import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowUpRight,
  Eraser,
  ImagePlus,
  Minus,
  Pencil,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react';

type SketchTool = 'pen' | 'line' | 'arrow' | 'rect' | 'eraser';

interface IdeaSketchPadProps {
  value: string;
  onChange: (dataUrl: string) => void;
  height?: number;
}

const COLORS = [
  { id: 'cyan', hex: '#22d3ee', label: 'Cyan' },
  { id: 'amber', hex: '#fbbf24', label: 'Amber' },
  { id: 'emerald', hex: '#34d399', label: 'Emerald' },
  { id: 'rose', hex: '#fb7185', label: 'Rose' },
  { id: 'white', hex: '#f8fafc', label: 'White' },
];

const CANVAS_W = 840;

function drawBlueprintGrid(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#070B12';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  const step = 28;
  for (let x = 0; x <= w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number
) {
  const headLen = 12;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(angle - Math.PI / 6),
    y2 - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(angle + Math.PI / 6),
    y2 - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.stroke();
}

export function IdeaSketchPad({ value, onChange, height = 320 }: IdeaSketchPadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<SketchTool>('pen');
  const [color, setColor] = useState('#22d3ee');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [history, setHistory] = useState<string[]>([]);

  const drawingRef = useRef(false);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);
  const snapshotRef = useRef<ImageData | null>(null);

  // Initialize or load existing sketch
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    drawBlueprintGrid(ctx, CANVAS_W, height);
    if (value) {
      const img = new Image();
      img.onload = () => {
        drawBlueprintGrid(ctx, CANVAS_W, height);
        ctx.drawImage(img, 0, 0, CANVAS_W, height);
      };
      img.src = value;
    }
  }, [value, height]);

  const getCoords = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / Math.max(rect.width, 1);
    const scaleY = height / Math.max(rect.height, 1);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const emitDataUrl = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      onChange(canvas.toDataURL('image/png'));
    } catch {
      // Ignore in test environments without canvas serialization
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    canvas.setPointerCapture?.(e.pointerId);
    const pt = getCoords(e);
    drawingRef.current = true;
    startPtRef.current = pt;

    try {
      setHistory((prev) => [...prev.slice(-14), canvas.toDataURL('image/png')]);
      snapshotRef.current = ctx.getImageData(0, 0, CANVAS_W, height);
    } catch {
      snapshotRef.current = null;
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = tool === 'eraser' ? '#070B12' : color;
    ctx.lineWidth = tool === 'eraser' ? strokeWidth * 4 : strokeWidth;

    if (tool === 'pen' || tool === 'eraser') {
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
      ctx.stroke();
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !startPtRef.current) return;

    const pt = getCoords(e);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = tool === 'eraser' ? '#070B12' : color;
    ctx.lineWidth = tool === 'eraser' ? strokeWidth * 4 : strokeWidth;

    if (tool === 'pen' || tool === 'eraser') {
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      return;
    }

    if (snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
    }
    const start = startPtRef.current;
    if (tool === 'line') {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    } else if (tool === 'arrow') {
      drawArrow(ctx, start.x, start.y, pt.x, pt.y);
    } else if (tool === 'rect') {
      ctx.strokeRect(start.x, start.y, pt.x - start.x, pt.y - start.y);
    }
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    startPtRef.current = null;
    snapshotRef.current = null;
    emitDataUrl();
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prevUrl = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    onChange(prevUrl);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      try {
        setHistory((prev) => [...prev.slice(-14), canvas.toDataURL('image/png')]);
      } catch {
        // ignore
      }
      drawBlueprintGrid(ctx, CANVAS_W, height);
    }
    onChange('');
  };

  const handleUploadImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) {
        onChange(result);
        return;
      }
      const img = new Image();
      img.onload = () => {
        drawBlueprintGrid(ctx, CANVAS_W, height);
        const scale = Math.min(CANVAS_W / img.width, height / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (CANVAS_W - dw) / 2, (height - dh) / 2, dw, dh);
        emitDataUrl();
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const tools: Array<{ id: SketchTool; label: string; icon: typeof Pencil }> = [
    { id: 'pen', label: 'Freehand Pen', icon: Pencil },
    { id: 'line', label: 'Straight Line', icon: Minus },
    { id: 'arrow', label: 'Arrow', icon: ArrowUpRight },
    { id: 'rect', label: 'Box / Block', icon: Square },
    { id: 'eraser', label: 'Eraser', icon: Eraser },
  ];

  return (
    <div className="space-y-2.5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0A101C] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {tools.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              title={label}
              aria-label={label}
              onClick={() => setTool(id)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                tool === id
                  ? 'border-cyan-500/50 bg-cyan-500/20 text-cyan-200'
                  : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{label.split(' ')[0]}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Color swatches */}
          <div className="flex items-center gap-1">
            {COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={`Color ${c.label}`}
                onClick={() => {
                  setColor(c.hex);
                  if (tool === 'eraser') setTool('pen');
                }}
                className={`h-5 w-5 rounded-full border-2 transition ${
                  color === c.hex && tool !== 'eraser'
                    ? 'scale-110 border-white'
                    : 'border-slate-700'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>

          {/* Width */}
          <select
            aria-label="Stroke width"
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(Number(e.target.value))}
            className="rounded-md border border-slate-700 bg-[#070B12] px-2 py-1 text-[11px] text-slate-200"
          >
            <option value={2}>Thin</option>
            <option value={3}>Medium</option>
            <option value={6}>Bold</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-[#070B12] px-2.5 py-1 text-[11px] text-slate-200 hover:border-cyan-500/40">
            <ImagePlus className="h-3.5 w-3.5 text-cyan-400" />
            <span>Upload Sketch</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUploadImage}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            aria-label="Undo sketch stroke"
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear sketch"
            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Blueprint Canvas */}
      <div className="overflow-hidden rounded-xl border border-cyan-500/25 bg-[#070B12]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={height}
          aria-label="Idea blueprint sketch canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="block w-full cursor-crosshair touch-none"
          style={{ aspectRatio: `${CANVAS_W} / ${height}` }}
        />
      </div>
      <p className="text-[11px] text-slate-500">
        Draw a quick block diagram, linkage, circuit, or flow — or upload a photo of a notebook
        sketch and annotate directly on top.
      </p>
    </div>
  );
}
