import React, { useEffect, useRef, useState, useCallback } from 'react';
import Konva from 'konva';
import {
  Pencil,
  Highlighter,
  Minus,
  MoveRight,
  Square,
  Circle as CircleIcon,
  Type,
  Eraser,
  Undo2,
  Trash2,
  Download,
  Lock,
  Unlock,
  X,
} from 'lucide-react';
import {
  WhiteboardBackground,
  WhiteboardItem,
  WhiteboardTool,
} from '../../types';

export interface ClassroomWhiteboardProps {
  mode: 'live' | 'standalone';
  items: WhiteboardItem[];
  background: WhiteboardBackground;
  canDraw: boolean;
  isHost: boolean;
  allowPupilDraw?: boolean;
  authorId?: number;
  authorName?: string;
  onAddItem: (item: WhiteboardItem) => void;
  onRemoveItem: (itemId: string) => void;
  onUndo: () => void;
  onClear: () => void;
  onChangeBackground: (bg: WhiteboardBackground) => void;
  onTogglePupilDraw?: (allow: boolean) => void;
  onCloseBoard?: () => void;
}

const LOGICAL_WIDTH = 1280;
const LOGICAL_HEIGHT = 720;

const COLOR_SWATCHES = [
  { label: 'Ink Slate', value: '#0f172a' },
  { label: 'Chalk White', value: '#ffffff' },
  { label: 'Royal Blue', value: '#2563eb' },
  { label: 'Crimson', value: '#dc2626' },
  { label: 'Emerald', value: '#059669' },
  { label: 'Amber', value: '#d97706' },
  { label: 'Violet', value: '#7c3aed' },
];

const STROKE_SIZES = [
  { label: 'Fine', value: 2 },
  { label: 'Medium', value: 4 },
  { label: 'Bold', value: 8 },
];

function createKonvaShapeFromItem(item: WhiteboardItem): Konva.Shape | null {
  const strokeWidth = item.strokeWidth || 4;
  const color = item.color || '#0f172a';
  const opacity = typeof item.opacity === 'number' ? item.opacity : 1;

  if (item.kind === 'stroke') {
    if (!item.points || item.points.length < 2) return null;
    const isHighlighter = item.tool === 'highlighter';
    return new Konva.Line({
      id: item.id,
      points: item.points,
      stroke: color,
      strokeWidth: isHighlighter ? Math.max(14, strokeWidth * 3) : strokeWidth,
      opacity: isHighlighter ? 0.35 : opacity,
      lineCap: 'round',
      lineJoin: 'round',
      tension: 0.35,
      hitStrokeWidth: 14,
    });
  }

  if (item.kind === 'shape') {
    if (item.tool === 'line' && item.points && item.points.length >= 4) {
      return new Konva.Line({
        id: item.id,
        points: item.points,
        stroke: color,
        strokeWidth,
        opacity,
        lineCap: 'round',
        hitStrokeWidth: 14,
      });
    }
    if (item.tool === 'arrow' && item.points && item.points.length >= 4) {
      return new Konva.Arrow({
        id: item.id,
        points: item.points,
        stroke: color,
        fill: color,
        strokeWidth,
        pointerLength: Math.max(10, strokeWidth * 3),
        pointerWidth: Math.max(8, strokeWidth * 2.5),
        opacity,
        lineCap: 'round',
        hitStrokeWidth: 14,
      });
    }
    if (item.tool === 'rect') {
      return new Konva.Rect({
        id: item.id,
        x: item.x ?? 0,
        y: item.y ?? 0,
        width: item.width ?? 0,
        height: item.height ?? 0,
        stroke: color,
        strokeWidth,
        opacity,
        cornerRadius: 2,
        hitStrokeWidth: 14,
      });
    }
    if (item.tool === 'circle') {
      return new Konva.Circle({
        id: item.id,
        x: item.x ?? 0,
        y: item.y ?? 0,
        radius: Math.max(1, item.radius ?? 1),
        stroke: color,
        strokeWidth,
        opacity,
        hitStrokeWidth: 14,
      });
    }
  }

  if (item.kind === 'text') {
    return new Konva.Text({
      id: item.id,
      x: item.x ?? 40,
      y: item.y ?? 40,
      text: item.text || '',
      fontSize: item.fontSize || 24,
      fontFamily: 'Inter, system-ui, sans-serif',
      fontStyle: '600',
      fill: color,
      opacity,
      padding: 4,
    });
  }

  return null;
}

export const ClassroomWhiteboard: React.FC<ClassroomWhiteboardProps> = ({
  mode,
  items,
  background,
  canDraw,
  isHost,
  allowPupilDraw = false,
  authorId,
  authorName,
  onAddItem,
  onRemoveItem,
  onUndo,
  onClear,
  onChangeBackground,
  onTogglePupilDraw,
  onCloseBoard,
}) => {
  const [activeTool, setActiveTool] = useState<WhiteboardTool>('pen');
  const [color, setColor] = useState<string>(background === 'chalkboard' ? '#ffffff' : '#0f172a');
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [confirmClear, setConfirmClear] = useState(false);

  // Floating text input state in logical coordinates (1280x720)
  const [pendingTextPos, setPendingTextPos] = useState<{ x: number; y: number } | null>(null);
  const [pendingTextValue, setPendingTextValue] = useState('');
  const textInputRef = useRef<HTMLInputElement | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const bgLayerRef = useRef<Konva.Layer | null>(null);
  const drawLayerRef = useRef<Konva.Layer | null>(null);
  const previewLayerRef = useRef<Konva.Layer | null>(null);
  const scaleRef = useRef<number>(1);

  // Drawing interaction refs (avoid React re-renders per mousemove)
  const isDrawingRef = useRef(false);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const activePointsRef = useRef<number[]>([]);
  const previewShapeRef = useRef<Konva.Shape | null>(null);

  // Latest props/callbacks in refs for Konva event handlers
  const toolRef = useRef(activeTool);
  const colorRef = useRef(color);
  const strokeRef = useRef(strokeWidth);
  const canDrawRef = useRef(canDraw);
  const isHostRef = useRef(isHost);
  const authorIdRef = useRef(authorId);
  const authorNameRef = useRef(authorName);
  const itemsRef = useRef(items);
  const onAddItemRef = useRef(onAddItem);
  const onRemoveItemRef = useRef(onRemoveItem);

  toolRef.current = activeTool;
  colorRef.current = color;
  strokeRef.current = strokeWidth;
  canDrawRef.current = canDraw;
  isHostRef.current = isHost;
  authorIdRef.current = authorId;
  authorNameRef.current = authorName;
  itemsRef.current = items;
  onAddItemRef.current = onAddItem;
  onRemoveItemRef.current = onRemoveItem;

  // Automatically pick legible default ink when switching between chalkboard and light paper
  useEffect(() => {
    if (background === 'chalkboard' && color === '#0f172a') {
      setColor('#ffffff');
    } else if (background !== 'chalkboard' && color === '#ffffff') {
      setColor('#0f172a');
    }
  }, [background, color]);

  useEffect(() => {
    if (pendingTextPos) {
      setTimeout(() => textInputRef.current?.focus(), 20);
    }
  }, [pendingTextPos]);

  const paintBackgroundLayer = useCallback((bg: WhiteboardBackground) => {
    const bgLayer = bgLayerRef.current;
    if (!bgLayer) return;
    bgLayer.destroyChildren();

    const isChalk = bg === 'chalkboard';
    const baseFill = isChalk ? '#143326' : '#ffffff';
    bgLayer.add(
      new Konva.Rect({
        x: 0,
        y: 0,
        width: LOGICAL_WIDTH,
        height: LOGICAL_HEIGHT,
        fill: baseFill,
        listening: false,
      })
    );

    if (bg === 'grid') {
      const step = 40;
      for (let x = step; x < LOGICAL_WIDTH; x += step) {
        bgLayer.add(
          new Konva.Line({
            points: [x, 0, x, LOGICAL_HEIGHT],
            stroke: '#e2e8f0',
            strokeWidth: 1,
            listening: false,
          })
        );
      }
      for (let y = step; y < LOGICAL_HEIGHT; y += step) {
        bgLayer.add(
          new Konva.Line({
            points: [0, y, LOGICAL_WIDTH, y],
            stroke: '#e2e8f0',
            strokeWidth: 1,
            listening: false,
          })
        );
      }
    } else if (bg === 'lined') {
      const step = 42;
      // Margin line
      bgLayer.add(
        new Konva.Line({
          points: [96, 0, 96, LOGICAL_HEIGHT],
          stroke: '#fda4af',
          strokeWidth: 1.5,
          listening: false,
        })
      );
      for (let y = 64; y < LOGICAL_HEIGHT; y += step) {
        bgLayer.add(
          new Konva.Line({
            points: [0, y, LOGICAL_WIDTH, y],
            stroke: '#cbd5e1',
            strokeWidth: 1,
            listening: false,
          })
        );
      }
    }

    bgLayer.batchDraw();
  }, []);

  const renderDrawItems = useCallback((list: WhiteboardItem[]) => {
    const drawLayer = drawLayerRef.current;
    if (!drawLayer) return;
    drawLayer.destroyChildren();

    for (const item of list) {
      const node = createKonvaShapeFromItem(item);
      if (node) {
        drawLayer.add(node);
      }
    }
    drawLayer.batchDraw();
  }, []);

  // Initialize Konva Stage inside refs once + attach ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const fitStage = (stage: Konva.Stage) => {
      const rect = container.getBoundingClientRect();
      const availW = Math.max(320, Math.floor(rect.width));
      const availH = Math.max(220, Math.floor(rect.height));
      const scale = Math.min(availW / LOGICAL_WIDTH, availH / LOGICAL_HEIGHT);
      const pixelW = Math.floor(LOGICAL_WIDTH * scale);
      const pixelH = Math.floor(LOGICAL_HEIGHT * scale);
      scaleRef.current = scale;
      stage.width(pixelW);
      stage.height(pixelH);
      stage.scale({ x: scale, y: scale });
      stage.batchDraw();
    };

    const stage = new Konva.Stage({
      container,
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
    });
    const bgLayer = new Konva.Layer({ listening: false });
    const drawLayer = new Konva.Layer();
    const previewLayer = new Konva.Layer({ listening: false });

    stage.add(bgLayer);
    stage.add(drawLayer);
    stage.add(previewLayer);

    stageRef.current = stage;
    bgLayerRef.current = bgLayer;
    drawLayerRef.current = drawLayer;
    previewLayerRef.current = previewLayer;

    paintBackgroundLayer(background);
    renderDrawItems(itemsRef.current);
    fitStage(stage);

    const getLogicalPointer = (): { x: number; y: number } | null => {
      const pos = stage.getPointerPosition();
      if (!pos) return null;
      const s = scaleRef.current || 1;
      return {
        x: Math.round((pos.x / s) * 10) / 10,
        y: Math.round((pos.y / s) * 10) / 10,
      };
    };

    stage.on('pointerdown', (evt) => {
      if (!canDrawRef.current) return;
      const tool = toolRef.current;

      if (tool === 'eraser') {
        const target = evt.target;
        if (target && target !== stage && target.id()) {
          const targetId = target.id();
          const matched = itemsRef.current.find((i) => i.id === targetId);
          if (matched) {
            const canDelete =
              isHostRef.current ||
              authorIdRef.current === undefined ||
              Number(matched.authorId) === Number(authorIdRef.current);
            if (canDelete) {
              onRemoveItemRef.current(targetId);
            }
          }
        }
        return;
      }

      const pt = getLogicalPointer();
      if (!pt) return;

      if (tool === 'text') {
        setPendingTextPos(pt);
        setPendingTextValue('');
        return;
      }

      isDrawingRef.current = true;
      startPointRef.current = pt;
      activePointsRef.current = [pt.x, pt.y];

      const pLayer = previewLayerRef.current;
      if (!pLayer) return;
      pLayer.destroyChildren();

      const col = colorRef.current;
      const sw = strokeRef.current;
      let shape: Konva.Shape | null = null;

      if (tool === 'pen' || tool === 'highlighter') {
        const isHL = tool === 'highlighter';
        shape = new Konva.Line({
          points: [pt.x, pt.y],
          stroke: col,
          strokeWidth: isHL ? Math.max(14, sw * 3) : sw,
          opacity: isHL ? 0.35 : 1,
          lineCap: 'round',
          lineJoin: 'round',
          tension: 0.35,
          listening: false,
        });
      } else if (tool === 'line') {
        shape = new Konva.Line({
          points: [pt.x, pt.y, pt.x, pt.y],
          stroke: col,
          strokeWidth: sw,
          lineCap: 'round',
          listening: false,
        });
      } else if (tool === 'arrow') {
        shape = new Konva.Arrow({
          points: [pt.x, pt.y, pt.x, pt.y],
          stroke: col,
          fill: col,
          strokeWidth: sw,
          pointerLength: Math.max(10, sw * 3),
          pointerWidth: Math.max(8, sw * 2.5),
          lineCap: 'round',
          listening: false,
        });
      } else if (tool === 'rect') {
        shape = new Konva.Rect({
          x: pt.x,
          y: pt.y,
          width: 0,
          height: 0,
          stroke: col,
          strokeWidth: sw,
          cornerRadius: 2,
          listening: false,
        });
      } else if (tool === 'circle') {
        shape = new Konva.Circle({
          x: pt.x,
          y: pt.y,
          radius: 1,
          stroke: col,
          strokeWidth: sw,
          listening: false,
        });
      }

      if (shape) {
        previewShapeRef.current = shape;
        pLayer.add(shape);
        pLayer.batchDraw();
      }
    });

    stage.on('pointermove', () => {
      if (!isDrawingRef.current || !startPointRef.current) return;
      const pt = getLogicalPointer();
      if (!pt) return;
      const tool = toolRef.current;
      const shape = previewShapeRef.current;
      if (!shape) return;

      if (tool === 'pen' || tool === 'highlighter') {
        const pts = activePointsRef.current;
        const lastX = pts[pts.length - 2];
        const lastY = pts[pts.length - 1];
        if (Math.hypot(pt.x - lastX, pt.y - lastY) >= 2) {
          pts.push(pt.x, pt.y);
          (shape as Konva.Line).points(pts);
        }
      } else if (tool === 'line' || tool === 'arrow') {
        const s = startPointRef.current;
        (shape as Konva.Line).points([s.x, s.y, pt.x, pt.y]);
      } else if (tool === 'rect') {
        const s = startPointRef.current;
        (shape as Konva.Rect).setAttrs({
          x: Math.min(s.x, pt.x),
          y: Math.min(s.y, pt.y),
          width: Math.abs(pt.x - s.x),
          height: Math.abs(pt.y - s.y),
        });
      } else if (tool === 'circle') {
        const s = startPointRef.current;
        const r = Math.hypot(pt.x - s.x, pt.y - s.y);
        (shape as Konva.Circle).radius(Math.max(1, r));
      }
      previewLayerRef.current?.batchDraw();
    });

    const finalizeStroke = () => {
      if (!isDrawingRef.current || !startPointRef.current) return;
      isDrawingRef.current = false;

      const s = startPointRef.current;
      const tool = toolRef.current;
      const shape = previewShapeRef.current;
      const pLayer = previewLayerRef.current;
      const col = colorRef.current;
      const sw = strokeRef.current;

      let committed: WhiteboardItem | null = null;
      const itemId = `wb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      if (tool === 'pen' || tool === 'highlighter') {
        const pts = [...activePointsRef.current];
        if (pts.length === 2) {
          pts.push(pts[0] + 0.5, pts[1] + 0.5);
        }
        committed = {
          id: itemId,
          kind: 'stroke',
          tool,
          color: col,
          strokeWidth: sw,
          opacity: tool === 'highlighter' ? 0.35 : 1,
          points: pts,
          authorId: authorIdRef.current,
          authorName: authorNameRef.current,
          createdAt: new Date().toISOString(),
        };
      } else if ((tool === 'line' || tool === 'arrow') && shape) {
        const pts = (shape as Konva.Line).points();
        if (pts.length >= 4 && Math.hypot(pts[2] - pts[0], pts[3] - pts[1]) >= 4) {
          committed = {
            id: itemId,
            kind: 'shape',
            tool,
            color: col,
            strokeWidth: sw,
            points: [...pts],
            authorId: authorIdRef.current,
            authorName: authorNameRef.current,
            createdAt: new Date().toISOString(),
          };
        }
      } else if (tool === 'rect' && shape) {
        const attrs = (shape as Konva.Rect).getAttrs();
        if ((attrs.width || 0) >= 4 && (attrs.height || 0) >= 4) {
          committed = {
            id: itemId,
            kind: 'shape',
            tool: 'rect',
            color: col,
            strokeWidth: sw,
            x: attrs.x,
            y: attrs.y,
            width: attrs.width,
            height: attrs.height,
            authorId: authorIdRef.current,
            authorName: authorNameRef.current,
            createdAt: new Date().toISOString(),
          };
        }
      } else if (tool === 'circle' && shape) {
        const radius = (shape as Konva.Circle).radius();
        if (radius >= 4) {
          committed = {
            id: itemId,
            kind: 'shape',
            tool: 'circle',
            color: col,
            strokeWidth: sw,
            x: s.x,
            y: s.y,
            radius: Math.round(radius * 10) / 10,
            authorId: authorIdRef.current,
            authorName: authorNameRef.current,
            createdAt: new Date().toISOString(),
          };
        }
      }

      pLayer?.destroyChildren();
      pLayer?.batchDraw();
      previewShapeRef.current = null;
      startPointRef.current = null;
      activePointsRef.current = [];

      if (committed) {
        onAddItemRef.current(committed);
      }
    };

    stage.on('pointerup pointercancel', finalizeStroke);
    window.addEventListener('pointerup', finalizeStroke);

    const observer = new ResizeObserver(() => {
      if (stageRef.current) {
        fitStage(stageRef.current);
      }
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      window.removeEventListener('pointerup', finalizeStroke);
      stage.destroy();
      stageRef.current = null;
      bgLayerRef.current = null;
      drawLayerRef.current = null;
      previewLayerRef.current = null;
    };
  }, [paintBackgroundLayer, renderDrawItems]);

  // Sync background prop changes
  useEffect(() => {
    paintBackgroundLayer(background);
  }, [background, paintBackgroundLayer]);

  // Sync items array changes cleanly into drawLayer without re-emitting WS events
  useEffect(() => {
    renderDrawItems(items);
  }, [items, renderDrawItems]);

  const handleCommitText = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = pendingTextValue.trim();
    if (pendingTextPos && clean) {
      onAddItem({
        id: `wb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: 'text',
        tool: 'text',
        color,
        strokeWidth,
        x: pendingTextPos.x,
        y: pendingTextPos.y,
        text: clean,
        fontSize: Math.max(18, strokeWidth * 5),
        authorId,
        authorName,
        createdAt: new Date().toISOString(),
      });
    }
    setPendingTextPos(null);
    setPendingTextValue('');
  };

  const handleExportPng = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const prevScale = { x: stage.scaleX(), y: stage.scaleY() };
    const prevW = stage.width();
    const prevH = stage.height();

    // Render full logical 1280x720 crisp export regardless of current viewport resize
    stage.scale({ x: 1, y: 1 });
    stage.width(LOGICAL_WIDTH);
    stage.height(LOGICAL_HEIGHT);
    const dataUrl = stage.toDataURL({ pixelRatio: 2, mimeType: 'image/png' });

    stage.scale(prevScale);
    stage.width(prevW);
    stage.height(prevH);
    stage.batchDraw();

    const link = document.createElement('a');
    link.download = `classroom-whiteboard-${new Date().toISOString().slice(0, 10)}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const tools: Array<{ id: WhiteboardTool; label: string; icon: React.ReactNode }> = [
    { id: 'pen', label: 'Pen', icon: <Pencil className="w-3.5 h-3.5" /> },
    { id: 'highlighter', label: 'Highlight', icon: <Highlighter className="w-3.5 h-3.5" /> },
    { id: 'line', label: 'Line', icon: <Minus className="w-3.5 h-3.5" /> },
    { id: 'arrow', label: 'Arrow', icon: <MoveRight className="w-3.5 h-3.5" /> },
    { id: 'rect', label: 'Box', icon: <Square className="w-3.5 h-3.5" /> },
    { id: 'circle', label: 'Circle', icon: <CircleIcon className="w-3.5 h-3.5" /> },
    { id: 'text', label: 'Text', icon: <Type className="w-3.5 h-3.5" /> },
    { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-3.5 h-3.5" /> },
  ];

  const backgrounds: Array<{ id: WhiteboardBackground; label: string }> = [
    { id: 'blank', label: 'Plain' },
    { id: 'grid', label: 'Grid' },
    { id: 'lined', label: 'Ruled' },
    { id: 'chalkboard', label: 'Chalk' },
  ];

  const isLive = mode === 'live';

  return (
    <div
      className={`flex flex-col rounded-xl overflow-hidden border ${
        isLive
          ? 'bg-slate-900 border-slate-700 text-slate-100 h-full min-h-[420px]'
          : 'ryn-solid-surface bg-white border-slate-200 text-slate-900 h-[74vh] min-h-[520px]'
      }`}
    >
      {/* Top Toolbar */}
      <div
        className={`px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2 ${
          isLive ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}
      >
        {/* Left: Tools & Swatches */}
        <div className="flex flex-wrap items-center gap-1.5">
          {canDraw ? (
            <>
              <div className="flex flex-wrap items-center gap-1">
                {tools.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTool(t.id)}
                    className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                      activeTool === t.id
                        ? 'bg-indigo-600 text-white'
                        : isLive
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                    title={t.label}
                  >
                    {t.icon}
                    <span className="hidden xl:inline">{t.label}</span>
                  </button>
                ))}
              </div>

              <div className={`h-5 w-px mx-1 ${isLive ? 'bg-slate-700' : 'bg-slate-300'}`} />

              {/* Color Swatches */}
              <div className="flex items-center gap-1">
                {COLOR_SWATCHES.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setColor(s.value)}
                    className={`w-5 h-5 rounded-full border cursor-pointer shrink-0 transition-transform ${
                      color === s.value
                        ? 'ring-2 ring-indigo-500 ring-offset-1 scale-110 border-white'
                        : 'border-slate-400/60 hover:scale-105'
                    }`}
                    style={{ backgroundColor: s.value }}
                    title={s.label}
                  />
                ))}
              </div>

              <div className={`h-5 w-px mx-1 ${isLive ? 'bg-slate-700' : 'bg-slate-300'}`} />

              {/* Stroke Width */}
              <div className="flex items-center gap-1">
                {STROKE_SIZES.map((sz) => (
                  <button
                    key={sz.value}
                    type="button"
                    onClick={() => setStrokeWidth(sz.value)}
                    className={`px-2 py-1 rounded text-[11px] font-mono font-semibold cursor-pointer whitespace-nowrap ${
                      strokeWidth === sz.value
                        ? 'bg-indigo-600 text-white'
                        : isLive
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {sz.value}px
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 text-xs font-medium text-amber-400 px-2 py-1">
              <Lock className="w-3.5 h-3.5" />
              <span>View-only mode · Teacher controls board drawing</span>
            </div>
          )}
        </div>

        {/* Right: Background, Undo, Clear, Export, Permissions */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(isHost || mode === 'standalone') && (
            <div className="flex items-center gap-1">
              {backgrounds.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => onChangeBackground(bg.id)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    background === bg.id
                      ? 'bg-emerald-600 text-white'
                      : isLive
                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {bg.label}
                </button>
              ))}
            </div>
          )}

          {canDraw && (
            <button
              type="button"
              onClick={onUndo}
              disabled={items.length === 0}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                isLive
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
              }`}
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
          )}

          {(isHost || mode === 'standalone') && (
            confirmClear ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    setConfirmClear(false);
                  }}
                  className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                    isLive ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={items.length === 0}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                  isLive
                    ? 'bg-slate-800 hover:bg-rose-900/60 text-rose-300'
                    : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )
          )}

          {isLive && isHost && onTogglePupilDraw && (
            <button
              type="button"
              onClick={() => onTogglePupilDraw(!allowPupilDraw)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                allowPupilDraw
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
              }`}
            >
              {allowPupilDraw ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{allowPupilDraw ? 'Pupils Can Draw' : 'Allow Pupils to Draw'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportPng}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
              isLive
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save PNG</span>
          </button>

          {onCloseBoard && (
            <button
              type="button"
              onClick={onCloseBoard}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close Board</span>
            </button>
          )}
        </div>
      </div>

      {/* Canvas Stage Container */}
      <div
        className={`relative flex-1 min-h-0 flex items-center justify-center p-2 overflow-hidden ${
          isLive ? 'bg-slate-950' : 'bg-slate-100'
        }`}
      >
        <div
          ref={containerRef}
          className={`w-full h-full flex items-center justify-center relative ${
            canDraw
              ? activeTool === 'eraser'
                ? 'cursor-pointer'
                : activeTool === 'text'
                ? 'cursor-text'
                : 'cursor-crosshair'
              : 'cursor-default'
          }`}
        />

        {/* Floating Text Input Overlay */}
        {pendingTextPos && (
          <form
            onSubmit={handleCommitText}
            className="absolute inset-x-0 bottom-4 mx-auto w-fit max-w-md z-20 bg-slate-900 border border-indigo-500 rounded-lg p-2 shadow-xl flex items-center gap-2"
          >
            <input
              ref={textInputRef}
              type="text"
              value={pendingTextValue}
              onChange={(e) => setPendingTextValue(e.target.value)}
              placeholder="Type text to place on board..."
              className="px-3 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-400 w-64"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Place Text
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingTextPos(null);
                setPendingTextValue('');
              }}
              className="px-2 py-1.5 rounded text-slate-400 hover:text-white text-xs cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
