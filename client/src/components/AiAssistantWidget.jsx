import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Send, Sparkles, X } from 'lucide-react';
import api from '../api/axios';

const QUICK_PROMPTS = [
  'Black party outfit under ₹1500',
  'Casual oversized tee size M',
  'Jacket for evening under ₹2500',
];

export default function AiAssistantWidget() {
  const { pincode } = useSelector((state) => state.location);
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState('');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  const handleAsk = async (text) => {
    const query = (text ?? prompt).trim();
    if (!query) return;
    if (!pincode) {
      setError('Please enter your Delhi NCR pincode on the home page first.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/ai/assist', { prompt: query, pincode });
      setReply(data.reply);
      setItems(data.recommendations || []);
      if (text) setPrompt(text);
    } catch (err) {
      setError(err.response?.data?.message || 'Assistant unavailable right now');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-3 text-xs font-semibold text-white shadow-lg transition hover:bg-stone-800"
      >
        <Sparkles className="h-4 w-4" />
        AI Stylist
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            className="fixed bottom-20 right-5 z-40 flex max-h-[75vh] w-[calc(100vw-2.5rem)] max-w-sm flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 bg-stone-900 px-4 py-3 text-white">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Sparkles className="h-4 w-4" />
                Flash Fit AI Stylist
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleAsk(q)}
                    className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {error && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
              )}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-stone-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Finding in-stock outfits near {pincode}...
                </div>
              )}

              {!loading && reply && (
                <div className="space-y-2.5">
                  <p className="rounded-2xl bg-stone-100 p-3 text-xs leading-relaxed text-stone-800">
                    {reply}
                  </p>
                  {items.map((item) => (
                    <Link
                      key={item._id}
                      to={`/products/${item._id}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-2xl border border-stone-200 p-2.5 transition hover:border-stone-400"
                    >
                      {item.images?.[0] ? (
                        <img
                          src={item.images[0]}
                          alt={item.title}
                          className="h-12 w-12 rounded-xl object-cover"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-xl bg-stone-100" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-stone-900">{item.title}</p>
                        <p className="text-[11px] text-stone-500">
                          ₹{item.price} • {item.store?.name}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAsk();
              }}
              className="flex items-center gap-2 border-t border-stone-200 p-3"
            >
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask for an outfit, color, budget..."
                className="flex-1 rounded-full border border-stone-300 px-3.5 py-2 text-xs outline-none focus:border-stone-900"
              />
              <button
                type="submit"
                disabled={loading}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
