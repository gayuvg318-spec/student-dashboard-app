import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Bot, LoaderCircle, MessageCircle, Send, Trash2, User } from 'lucide-react';
import { AppNavbar } from '@/components/app-navbar';
import { useAuth } from '@/contexts/use-auth';
import { apiRequest } from '@/lib/api';

const initialMessages: ChatMessage[] = [
  { role: 'assistant', content: 'Hi! I’m your StudentHub AI assistant. What would you like help with?' },
];

type ChatMessage = { role: 'user' | 'assistant'; content: string };

const replySchema = z.object({ reply: z.string().min(1) });

export const Route = createFileRoute('/chat')({
  head: () => ({ meta: [{ title: 'AI Assistant · Student Hub' }] }),
  component: ChatPage,
});

function ChatPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (auth.ready && !auth.session) void navigate({ to: '/login', replace: true });
  }, [auth.ready, auth.session, navigate]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = message.trim();
    if (!content || sending) return;

    setError('');
    setMessage('');
    setMessages(current => [...current, { role: 'user', content }]);
    setSending(true);
    try {
      const response = await apiRequest('/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: content,
        }),
      });
      const result = replySchema.safeParse(response);
      if (!result.success) throw new Error('The AI service returned an invalid response.');
      setMessages(current => [...current, { role: 'assistant', content: result.data.reply }]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to get a response. Please try again.');
    } finally {
      setSending(false);
    }
  }

  async function clearChat() {
    setError('');
    setClearing(true);
    try {
      await apiRequest('/chat/memory', { method: 'DELETE' });
      setMessages([...initialMessages]);
      setMessage('');
    } catch (clearError) {
      setError(clearError instanceof Error ? clearError.message : 'The conversation could not be cleared.');
    } finally {
      setClearing(false);
    }
  }

  if (!auth.ready || !auth.session) {
    return <div className="loading-screen"><MessageCircle size={36} /><p>Loading...</p></div>;
  }

  return (
    <div className="app-shell">
      <AppNavbar active="chat" />
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>AI Assistant</strong></div>
          <span className="assistant-user">{auth.session.user.name}</span>
        </header>
        <main className="assistant-page">
          <div className="assistant-heading">
            <div><div className="eyebrow">ASK, EXPLORE, LEARN</div><h1>AI Assistant</h1></div>
            <button className="secondary-button" type="button" onClick={() => void clearChat()} disabled={sending || clearing}>
              <Trash2 size={16} />{clearing ? 'Clearing…' : 'Clear chat'}
            </button>
          </div>
          <p className="assistant-disclaimer">Powered by Groq. Answers can be wrong, so check important facts.</p>
          <section className="chat-panel" aria-label="AI Assistant conversation">
            <div className="chat-messages" aria-live="polite">
              {messages.map((item, index) => (
                <article className={`chat-message ${item.role}`} key={`${item.role}-${index}`}>
                  <span className="chat-avatar">{item.role === 'assistant' ? <Bot size={18} /> : <User size={18} />}</span>
                  <p>{item.content}</p>
                </article>
              ))}
              {sending && <div className="chat-pending"><LoaderCircle size={17} className="spin" />Thinking...</div>}
              <div ref={bottomRef} />
            </div>
            {error && <p className="assistant-error" role="alert">{error}</p>}
            <form className="assistant-composer" onSubmit={sendMessage}>
              <label className="sr-only" htmlFor="chat-question">Ask a question...</label>
              <textarea
                id="chat-question"
                placeholder="Ask a question..."
                value={message}
                maxLength={8000}
                rows={2}
                onChange={event => setMessage(event.target.value)}
                disabled={sending}
              />
              <button className="primary-button" type="submit" disabled={sending || !message.trim()}>
                {sending ? <LoaderCircle size={17} className="spin" /> : <Send size={17} />}Send
              </button>
            </form>
          </section>
        </main>
      </div>
    </div>
  );
}
