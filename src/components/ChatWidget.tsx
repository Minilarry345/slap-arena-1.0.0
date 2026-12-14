import { useEffect, useRef, useState } from 'react';
import { AlertCircle, MessageSquare, Send, X } from 'lucide-react';
import type { ChatMessage } from '../types/game';
import { containsProfanity } from '../utils/profanityFilter';

interface ChatWidgetProps {
  messages: ChatMessage[];
  localPlayerId: string;
  inRoom: boolean;
  currentRoomId: string | null;
  chatError: string | null;
  onClearChatError: () => void;
  onSendMessage: (text: string, channel: 'global' | 'sala') => void;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function ChatWidget({
  messages,
  localPlayerId,
  inRoom,
  currentRoomId,
  chatError,
  onClearChatError,
  onSendMessage,
}: ChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<'global' | 'sala'>('global');
  const [draft, setDraft] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const lastSeenCountRef = useRef(messages.length);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const hasProfanity = draft.trim().length > 0 && containsProfanity(draft);

  const activeChannel: 'global' | 'sala' = inRoom && channel === 'sala' ? 'sala' : 'global';

  const visibleMessages = messages.filter((m) =>
    activeChannel === 'sala'
      ? m.channel === 'sala' && m.roomId === currentRoomId
      : m.channel === 'global'
  );

  useEffect(() => {
    if (open) {
      setUnreadCount(0);
      lastSeenCountRef.current = messages.length;
    } else if (messages.length > lastSeenCountRef.current) {
      const newlyArrived = messages
        .slice(lastSeenCountRef.current)
        .filter((m) => m.senderId !== localPlayerId).length;
      if (newlyArrived > 0) {
        setUnreadCount((c) => Math.min(99, c + newlyArrived));
      }
      lastSeenCountRef.current = messages.length;
    } else {
      lastSeenCountRef.current = messages.length;
    }
  }, [messages, open, localPlayerId]);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, visibleMessages.length]);

  function handleOpen() {
    setOpen(true);
    setUnreadCount(0);
    setTimeout(() => inputRef.current?.focus(), 40);
  }

  function handleClose() {
    setOpen(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    if (containsProfanity(text)) {
      setLocalError('No se permiten malas palabras en el chat.');
      return;
    }
    setLocalError(null);
    onClearChatError();
    onSendMessage(text, activeChannel);
    setDraft('');
  }

  if (!open) {
    return (
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleOpen}
        aria-label="Abrir chat"
        className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#131722] hover:bg-[#1b2131] border border-white/15 text-white text-sm font-semibold shadow-xl flex items-center gap-2.5 cursor-pointer transition-colors"
      >
        <MessageSquare className="w-4 h-4 text-amber-400" />
        <span>Chat</span>
        {unreadCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[11px] font-bold font-mono tabular-nums">
            {unreadCount}
          </span>
        )}
      </button>
    );
  }

  return (
    <div
      className="fixed bottom-5 right-5 z-50 w-[min(22rem,calc(100vw-2rem))] sm:w-96 bg-[#131722] border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      style={{ height: '24rem' }}
    >
      {/* Header */}
      <div className="px-4 py-3 bg-[#0B0D12] border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-bold text-sm text-white">Chat</span>
          {inRoom && (
            <div className="flex items-center gap-1 ml-2 bg-[#131722] border border-white/10 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setChannel('global')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                  activeChannel === 'global'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Global
              </button>
              <button
                type="button"
                onClick={() => setChannel('sala')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                  activeChannel === 'sala'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sala
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleClose}
          aria-label="Cerrar chat"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5">
        {visibleMessages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center text-xs text-slate-500 px-4">
            No hay comentarios todavía. ¡Escribe algo para saludar a los demás!
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isOwn = msg.senderId === localPlayerId;
            return (
              <div
                key={msg.id}
                className={`rounded-xl px-3 py-2 text-xs border ${
                  isOwn
                    ? 'bg-amber-500/10 border-amber-500/30 ml-4'
                    : 'bg-[#0B0D12] border-white/10 mr-4'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span
                    className={`font-bold truncate ${
                      isOwn ? 'text-amber-300' : 'text-sky-300'
                    }`}
                  >
                    {msg.username} {isOwn ? '(Tú)' : ''}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono tabular-nums shrink-0">
                    {formatTime(msg.createdAt)}
                  </span>
                </div>
                <p className="text-slate-200 leading-relaxed break-words">{msg.text}</p>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Warning Banner when profanity is detected */}
      {(hasProfanity || localError || chatError) && (
        <div className="px-3.5 py-2 bg-red-950/80 border-t border-red-500/30 flex items-center gap-2 text-[11px] text-red-200">
          <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
          <span>
            {hasProfanity
              ? 'No se permiten malas palabras en el chat.'
              : localError || chatError}
          </span>
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="p-2.5 bg-[#0B0D12] border-t border-white/10 flex items-center gap-2"
      >
        <input
          ref={inputRef}
          type="text"
          value={draft}
          maxLength={240}
          onChange={(e) => {
            setDraft(e.target.value);
            if (localError) setLocalError(null);
            if (chatError) onClearChatError();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              handleClose();
            }
          }}
          placeholder="Comenta cualquier cosa..."
          className={`flex-1 bg-[#131722] border rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none ${
            hasProfanity ? 'border-red-500' : 'border-white/15 focus:border-amber-500'
          }`}
        />
        <button
          type="submit"
          disabled={!draft.trim() || hasProfanity}
          aria-label="Enviar mensaje"
          className="p-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 cursor-pointer disabled:cursor-not-allowed transition-colors"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
