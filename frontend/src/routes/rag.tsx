import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { z } from 'zod';
import { Bot, FileText, LoaderCircle, Send, Trash2, Upload, User, X } from 'lucide-react';
import { AppNavbar } from '@/components/app-navbar';
import { useAuth } from '@/contexts/use-auth';
import { apiRequest } from '@/lib/api';

type Source = { filename: string; chunk: number };
type RagMessage = { role: 'user' | 'assistant'; content: string; sources?: Source[] };
type UploadedDocument = { filename: string; displayName: string; chunksCount: number };

const acceptedExtensions = new Set(['.pdf', '.txt', '.md', '.docx', '.csv']);
const initialMessages: RagMessage[] = [
  { role: 'assistant', content: 'Upload a document, then ask me a question about its contents.' },
];
const uploadSchema = z.object({ filename: z.string().min(1), chunksCount: z.number().int().positive() });
const answerSchema = z.object({
  answer: z.string().optional(),
  reply: z.string().optional(),
  sources: z.array(z.object({ filename: z.string(), chunk: z.number().int().positive() })),
});

export const Route = createFileRoute('/rag')({
  head: () => ({ meta: [{ title: 'RAG Assistant · Student Hub' }] }),
  component: RagPage,
});

function RagPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [messages, setMessages] = useState<RagMessage[]>(initialMessages);
  const [question, setQuestion] = useState('');
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (auth.ready && !auth.session) void navigate({ to: '/login', replace: true });
  }, [auth.ready, auth.session, navigate]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, asking]);

  async function uploadFiles(files: FileList | File[]) {
    if (uploading) return;
    setError('');
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
        if (!acceptedExtensions.has(extension)) {
          setError(`${file.name}: choose a PDF, TXT, MD, DOCX, or CSV file.`);
          continue;
        }
        if (file.size > 10 * 1024 * 1024) {
          setError(`${file.name}: the file exceeds the 10 MB limit.`);
          continue;
        }
        const formData = new FormData();
        formData.append('file', file);
        const response = await apiRequest('/rag/upload', { method: 'POST', body: formData });
        const result = uploadSchema.safeParse(response);
        if (!result.success) throw new Error('The server returned an invalid upload response.');
        setDocuments(current => [
          ...current,
          { ...result.data, displayName: file.name },
        ]);
      }
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'The document could not be uploaded.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files.length) void uploadFiles(event.dataTransfer.files);
  }

  async function removeDocument(document: UploadedDocument) {
    setError('');
    setRemoving(document.filename);
    try {
      await apiRequest(`/rag/documents/${encodeURIComponent(document.filename)}`, { method: 'DELETE' });
      setDocuments(current => current.filter(item => item.filename !== document.filename));
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'The document could not be removed.');
    } finally {
      setRemoving(null);
    }
  }

  async function askQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = question.trim();
    if (!content || !documents.length || asking) return;
    setError('');
    setQuestion('');
    setMessages(current => [...current, { role: 'user', content }]);
    setAsking(true);
    try {
      const response = await apiRequest('/rag/ask', {
        method: 'POST',
        body: JSON.stringify({
          question: content,
          filenames: documents.map(document => document.filename),
        }),
      });
      const result = answerSchema.safeParse(response);
      if (!result.success) throw new Error('The RAG service returned an invalid response.');
      const data = result.data;
      setMessages(current => [
        ...current,
        {
          role: 'assistant',
          content: data.answer || data.reply || 'No answer returned',
          sources: data.sources,
        },
      ]);
    } catch (askError) {
      setError(askError instanceof Error ? askError.message : 'Unable to answer from these documents.');
    } finally {
      setAsking(false);
    }
  }

  async function clearChat() {
    setError('');
    setClearing(true);
    try {
      await apiRequest('/rag/memory', { method: 'DELETE' });
      setMessages([...initialMessages]);
      setQuestion('');
    } catch (clearError) {
      setError(clearError instanceof Error ? clearError.message : 'The conversation could not be cleared.');
    } finally {
      setClearing(false);
    }
  }

  if (!auth.ready || !auth.session) {
    return <div className="loading-screen"><FileText size={36} /><p>Loading...</p></div>;
  }

  return (
    <div className="app-shell">
      <AppNavbar active="rag" />
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>RAG Assistant</strong></div>
          <span className="assistant-user">{auth.session.user.name}</span>
        </header>
        <main className="assistant-page">
          <div className="assistant-heading">
            <div><div className="eyebrow">ANSWERS GROUNDED IN YOUR FILES</div><h1>RAG Assistant</h1></div>
            <button className="secondary-button" type="button" onClick={() => void clearChat()} disabled={asking || clearing}>
              <Trash2 size={16} />{clearing ? 'Clearing…' : 'Clear chat'}
            </button>
          </div>
          <p className="assistant-disclaimer">Upload a document, then ask questions from it. Powered by LangChain, Hugging Face and Groq.</p>

          <section className="rag-panel" aria-label="Document question answering">
            <div
              className={`upload-dropzone ${dragging ? 'dragging' : ''}`}
              onDragOver={event => { event.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                className="sr-only"
                type="file"
                accept=".pdf,.txt,.md,.docx,.csv"
                multiple
                onChange={event => { if (event.target.files) void uploadFiles(event.target.files); }}
              />
              <span className="upload-icon"><Upload size={21} /></span>
              <strong>Upload document</strong>
              <p>Drop a file here or choose one. PDF, TXT, MD, DOCX, or CSV · Max 10 MB</p>
              <button type="button" className="secondary-button" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                {uploading ? <LoaderCircle size={16} className="spin" /> : <Upload size={16} />}
                {uploading ? 'Uploading...' : 'Choose file'}
              </button>
            </div>

            {documents.length > 0 && (
              <div className="document-section">
                <h2>Your documents <span>{documents.length}</span></h2>
                <div className="document-chips">
                  {documents.map(document => (
                    <div className="document-chip" key={document.filename}>
                      <FileText size={16} />
                      <span title={document.displayName}>{document.displayName}</span>
                      <small>{document.chunksCount} chunks</small>
                      <button type="button" aria-label={`Remove ${document.displayName}`} disabled={removing === document.filename} onClick={() => void removeDocument(document)}>
                        {removing === document.filename ? <LoaderCircle size={15} className="spin" /> : <X size={15} />}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rag-chat">
              <div className="chat-messages" aria-live="polite">
                {messages.map((item, index) => (
                  <article className={`chat-message ${item.role}`} key={`${item.role}-${index}`}>
                    <span className="chat-avatar">{item.role === 'assistant' ? <Bot size={18} /> : <User size={18} />}</span>
                    <div className="chat-message-content">
                      <p>{item.content}</p>
                      {item.sources && item.sources.length > 0 && (
                        <div className="source-citations">
                          <strong>Sources</strong>
                          {item.sources.map((source, sourceIndex) => (
                            <span key={`${source.filename}-${source.chunk}-${sourceIndex}`}>{source.filename} · chunk {source.chunk}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
                {asking && <div className="chat-pending"><LoaderCircle size={17} className="spin" />Searching your documents...</div>}
                <div ref={bottomRef} />
              </div>
              {error && <p className="assistant-error" role="alert">{error}</p>}
              <form className="assistant-composer" onSubmit={askQuestion}>
                <label className="sr-only" htmlFor="rag-question">Ask a question about your documents</label>
                <textarea
                  id="rag-question"
                  placeholder={documents.length ? 'Ask a question about your documents...' : 'Upload a document to get started...'}
                  value={question}
                  maxLength={4000}
                  rows={2}
                  onChange={event => setQuestion(event.target.value)}
                  disabled={!documents.length || asking}
                />
                <button className="primary-button" type="submit" disabled={!documents.length || asking || !question.trim()}>
                  {asking ? <LoaderCircle size={17} className="spin" /> : <Send size={17} />}Ask
                </button>
              </form>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
