'use client';
import { useRef } from 'react';
import { usePathname } from 'next/navigation';
import { MessageCircle, X } from 'lucide-react';
import { AiAssistant } from './ai-assistant';
import { useAuth } from './auth-provider';
export function ChatDock() {
  const path = usePathname();
  const { user } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  if (path.startsWith('/doc/')) return null;
  return (
    <>
      <button
        className="chat-launch" aria-label="Mở trợ lý AI"
        onClick={() => dialog.current?.showModal()}
        aria-haspopup="dialog"
      >
        <MessageCircle size={30} />
      </button>
      <dialog ref={dialog} aria-label="Trò chuyện với trợ lý Mộng Thư Các" className="chat-window">
        <header>
          <strong>Trợ lý Mộng Thư Các</strong>
          <button aria-label="Đóng trò chuyện" onClick={() => dialog.current?.close()}>
            <X size={18} />
          </button>
        </header>
        <AiAssistant key={user?.id || 'guest'} />
      </dialog>
    </>
  );
}
