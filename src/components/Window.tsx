import { motion, useDragControls } from 'motion/react';
import { X, Minus } from 'lucide-react';
import { memo, ReactNode, RefObject } from 'react';

interface WindowProps {
  title: string;
  children: ReactNode;
  onClose: () => void;
  onMinimize?: () => void;
  isMinimized?: boolean;
  defaultPosition?: { x: number; y: number };
  zIndex?: number;
  isActive?: boolean;
  onFocus?: () => void;
  constraintsRef?: RefObject<HTMLElement | null>;
}

function Window({
  title,
  children,
  onClose,
  onMinimize,
  isMinimized = false,
  defaultPosition = { x: 50, y: 50 },
  zIndex = 10,
  isActive = false,
  onFocus,
  constraintsRef,
}: WindowProps) {
  const dragControls = useDragControls();

  return (
    <motion.div
      drag
      dragControls={dragControls}
      dragListener={false}
      dragMomentum={false}
      dragElastic={0}
      dragConstraints={constraintsRef}
      onMouseDownCapture={onFocus}
      style={{ top: defaultPosition.y, left: defaultPosition.x, zIndex }}
      className={`absolute glass flex flex-col rounded-2xl overflow-hidden shadow-2xl backdrop-blur-2xl bg-zinc-950/80 max-h-[calc(100vh-4.5rem)] max-w-[calc(100vw-1rem)] will-change-transform transition-[opacity,border-color,box-shadow] duration-200 ${
        isActive
          ? 'border border-purple-400/35 shadow-[0_20px_50px_rgba(0,0,0,0.6),0_0_20px_rgba(168,85,247,0.15)]'
          : 'border border-white/10'
      } ${isMinimized ? 'opacity-0 pointer-events-none scale-95' : 'opacity-100 scale-100'}`}
      aria-hidden={isMinimized}
    >
      {/* Title Bar - Drag Handle */}
      <div
        onPointerDown={(e) => dragControls.start(e)}
        className="h-10 shrink-0 bg-white/5 border-b border-white/10 flex items-center justify-between px-4 cursor-grab active:cursor-grabbing text-white/60 hover:text-white/90 transition-colors touch-none select-none"
      >
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest font-bold">
          <span
            className={`w-2 h-2 rounded-full transition-colors ${
              isActive ? 'bg-emerald-400 shadow-[0_0_8px_#4ade80]' : 'bg-white/20'
            }`}
          />
          {title}
        </div>
        <div
          className="flex items-center gap-2"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {onMinimize && (
            <button
              type="button"
              onClick={onMinimize}
              aria-label={`Minimize ${title}`}
              className="p-1 rounded-md hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="p-1 rounded-md hover:bg-pink-500/20 hover:text-pink-400 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="p-2 flex-1 overflow-y-auto">{children}</div>
    </motion.div>
  );
}

export default memo(Window);
