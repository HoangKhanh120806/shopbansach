import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Send } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { authService } from '../../services/authService';
import { bookService } from '../../services/bookService';
import { chatService } from '../../services/chatService';
import { UserRole } from '../../utils/constants';
import { formatDateTime, formatPrice } from '../../utils/currency';

export default function ChatPage() {
  const { sellerId } = useParams();
  const [searchParams] = useSearchParams();
  const bookId = searchParams.get('bookId');
  const navigate = useNavigate();
  const { firebaseUser, user } = useAuth();
  const { showToast } = useToast();

  const [otherUser, setOtherUser] = useState(null);
  const [selectedBook, setSelectedBook] = useState(null);
  const [roomId, setRoomId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const bottomRef = useRef(null);

  useEffect(() => {
    if (!firebaseUser?.uid || !user || !sellerId) return;
    if (sellerId === firebaseUser.uid) {
      showToast('Bạn không thể tự nhắn tin cho chính mình', 'error');
      navigate(-1);
      return;
    }

    let unsub = null;
    let active = true;

    async function initChat() {
      setLoading(true);
      try {
        const [targetUser, bookData] = await Promise.all([
          authService.getUserById(sellerId),
          bookId ? bookService.getBookById(bookId) : Promise.resolve(null),
        ]);
        if (!active) return;

        if (!targetUser) {
          showToast('Không tìm thấy người dùng', 'error');
          setLoading(false);
          return;
        }
        setOtherUser(targetUser);
        setSelectedBook(bookData);

        const rId = await chatService.getOrCreateChatRoom(user, targetUser, bookId);
        if (!active) return;
        setRoomId(rId);
        await chatService.markMessagesAsRead(rId, firebaseUser.uid);

        unsub = chatService.subscribeMessages(
          rId,
          (msgs) => {
            setMessages(msgs);
            setLoading(false);
            if (msgs.some((m) => m.receiverId === firebaseUser.uid && !m.read)) {
              chatService.markMessagesAsRead(rId, firebaseUser.uid);
            }
          },
          () => setLoading(false)
        );
      } catch (err) {
        if (active) {
          showToast(err.message || 'Lỗi tải phòng chat', 'error');
          setLoading(false);
        }
      }
    }

    initChat();

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [firebaseUser?.uid, user, sellerId, bookId, navigate, showToast]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !roomId || !firebaseUser?.uid || !otherUser?.id) return;

    setSending(true);
    setText('');
    try {
      await chatService.sendMessage(
        roomId,
        firebaseUser.uid,
        otherUser.id,
        trimmed,
        user?.name || 'Người dùng'
      );
    } catch (err) {
      setText(trimmed);
      showToast(err.message || 'Không thể gửi tin nhắn', 'error');
    } finally {
      setSending(false);
    }
  };

  const titleName =
    otherUser?.role === UserRole.SELLER && otherUser?.shopName?.trim()
      ? otherUser.shopName
      : otherUser?.name || 'Trò chuyện';

  return (
    <div style={{ maxWidth: 740, margin: '0 auto', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 140px)' }}>
      <PageHeader title={titleName} />

      {selectedBook && (
        <div
          className="card"
          onClick={() => navigate(`/book/${encodeURIComponent(selectedBook.id)}`)}
          style={{
            padding: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 12,
            cursor: 'pointer',
          }}
        >
          <img
            src={selectedBook.imageUrl || ''}
            alt={selectedBook.title}
            style={{ width: 40, height: 54, objectFit: 'cover', borderRadius: 6 }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{selectedBook.title}</div>
            <div style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.85rem' }}>
              {formatPrice(selectedBook.price)}
            </div>
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)' }}>Xem sách →</span>
        </div>
      )}

      <div
        className="card"
        style={{
          flex: 1,
          padding: 16,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          marginBottom: 12,
        }}
      >
        {loading ? (
          <LoadingScreen />
        ) : messages.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--on-surface-variant)', margin: 'auto' }}>
            Hãy gửi lời chào để bắt đầu cuộc trò chuyện!
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === firebaseUser?.uid;
            return (
              <div
                key={msg.id}
                style={{
                  alignSelf: isMine ? 'flex-end' : 'flex-start',
                  maxWidth: '78%',
                  padding: '10px 14px',
                  borderRadius: 16,
                  background: isMine ? 'var(--primary)' : 'var(--surface-variant)',
                  color: isMine ? 'var(--on-primary)' : 'var(--on-surface)',
                }}
              >
                <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{msg.message}</div>
                <div
                  style={{
                    fontSize: '0.7rem',
                    opacity: 0.72,
                    marginTop: 4,
                    textAlign: 'right',
                  }}
                >
                  {formatDateTime(msg.timestamp)}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} style={{ display: 'flex', gap: 8 }}>
        <input
          type="text"
          className="input"
          placeholder="Nhập tin nhắn..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={sending || !text.trim()}>
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}
