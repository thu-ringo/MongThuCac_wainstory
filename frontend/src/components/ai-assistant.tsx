'use client';
import { BookOpen } from '@/components/pavilion-icons';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { AutoTextarea } from './auto-textarea';
import { Sparkles, ArrowUpRight, Send } from 'lucide-react';
import { api, post } from '@/lib/api';
import { useAuth } from './auth-provider';
type Answer = {
  answer: string;
  model: string;
  sources: { id: string; title: string; text: string; href: string }[];
};
export function AiAssistant({ chapterId }: { chapterId?: string }) {
  const { user } = useAuth();
  const [question, setQuestion] = useState(''),
    [consent, setConsent] = useState(false),
    [busy, setBusy] = useState(false),
    [messages, setMessages] = useState<{ question: string; answer: Answer }[]>([]),
    [error, setError] = useState(''),
    [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    api<{ enabled: boolean }>('/ai/status')
      .then((x) => setEnabled(x.enabled))
      .catch(() => setEnabled(false));
  }, []);
  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const answer = await post<Answer>('/ai/ask', {
        question,
        chapterId: chapterId || null,
        consent,
      });
      setMessages((previous) => [...previous, { question, answer }]);
      setQuestion('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={`ai-assistant ${chapterId ? 'ai-reading' : ''}`}>
      <img className="chat-fox" src="/fox-reading-assistant.webp" alt="" width={150} height={120} />
      <div className="ai-heading">
        <span className="ai-orb">
          <Sparkles size={22} />
        </span>
        <div>
          <h2>{chapterId ? 'Hiểu thêm một trang' : 'Hôm nay, bạn muốn đọc điều gì?'}</h2>
        </div>
        <span className="ai-tag">AI</span>
      </div>
      {!user ? (
        <Link href="/dang-nhap" className="button button-light">
          <BookOpen size={17} />
          Đăng nhập để trò chuyện
        </Link>
      ) : (
        <>
          <form onSubmit={ask}>
            <label
              className="sr-only"
              htmlFor={chapterId ? 'ai-reading-question' : 'ai-discovery-question'}
            >
              Câu hỏi dành cho AI
            </label>
            <div className="chat-compose">
              <AutoTextarea
                id={chapterId ? 'ai-reading-question' : 'ai-discovery-question'}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                minLength={3}
                maxLength={1000}
                required
                placeholder={
                  chapterId
                    ? 'Điều gì trong chương khiến bạn tò mò?'
                    : 'Một câu chuyện như thế nào sẽ hợp với hôm nay?'
                }
              />
              <button
                type="submit"
                className="chat-send"
                aria-label="Gửi câu hỏi"
                disabled={busy || !consent || enabled === false}
              >
                <Send size={20} />
              </button>
            </div>
            <label className="consent-check">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                required
              />
              <span>
                Đồng ý gửi câu hỏi và đoạn sách liên quan tới OpenAI. Không gửi thông tin tài khoản
                hoặc ghi chú riêng.
              </span>
            </label>
          </form>
        </>
      )}
      {enabled === false && (
        <div className="ai-config-note">
          Trợ lý hiện chưa sẵn sàng. Bạn vẫn có thể tìm truyện trong thư viện.
        </div>
      )}
      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}
      {messages.map(({ question: prompt, answer }, index) => (
        <div key={index} className="ai-answer" aria-live="polite">
          <strong>{prompt}</strong>
          <p>{answer.answer}</p>
          <div className="ai-sources">
            {answer.sources.map((s, i) => (
              <Link key={s.id} href={s.href}>
                [{i + 1}] {s.title}
                <ArrowUpRight size={13} />
              </Link>
            ))}
          </div>
          <small>AI có thể hiểu sai. Hãy đối chiếu nguồn. · {answer.model}</small>
        </div>
      ))}
    </section>
  );
}
