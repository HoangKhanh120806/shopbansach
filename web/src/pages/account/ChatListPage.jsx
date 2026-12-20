import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle, User as UserIcon } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import { LoadingScreen } from '../../components/RouteGuards';
import { useAuth } from '../../contexts/AuthContext';
import { chatService } from '../../services/chatService';
import { formatDateTime } from '../../utils/currency';

export default function ChatListPage() {
  const navigate = useNavigate();
  const { firebaseUser } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser?.uid) return;
    setLoading(true);
    const unsub = chatService.subscribeChatRooms(
      firebaseUser.uid,
      (list) => {
        setRooms(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [firebaseUser?.uid]);

  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }}>
      <PageHeader title="Tin nhắn" />

      {loading ? (
        <LoadingScreen />
      ) : rooms.length === 0 ? (
        <div className="empty-box">
          <MessageCircle size={36} style={{ marginBottom: 8 }} />
          <p style={{ margin: 0 }}>Bạn chưa có cuộc trò chuyện nào.</p>
        </div>
      ) : (
        <div className="menu-list">
          {rooms.map((room) => {
            const otherId = (room.participantIds || []).find((id) => id !== firebaseUser?.uid) || '';
            const otherName = room.participantNames?.[otherId] || 'Người dùng';
            const otherAvatar = room.participantAvatars?.[otherId];
            const unread = Number(room.unreadCounts?.[firebaseUser?.uid] || 0);

            return (
              <button
                key={room.id}
                type="button"
                className="menu-row"
                onClick={() => navigate(`/chat/${encodeURIComponent(otherId)}`)}
              >
                {otherAvatar ? (
                  <img
                    src={otherAvatar}
                    alt={otherName}
                    style={{ width: 46, height: 46, borderRadius: '50%', objectFit: 'cover' }}
                  />
                ) : (
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: '50%',
                      background: 'var(--surface-variant)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <UserIcon size={22} color="var(--primary)" />
                  </div>
                )}

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong style={{ fontSize: '0.96rem' }}>{otherName}</strong>
                    <span style={{ fontSize: '0.76rem', color: 'var(--on-surface-variant)' }}>
                      {formatDateTime(room.lastMessageTimestamp)}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: '0.86rem',
                      color: unread > 0 ? 'var(--on-surface)' : 'var(--on-surface-variant)',
                      fontWeight: unread > 0 ? 700 : 400,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {room.lastMessage || 'Bắt đầu trò chuyện...'}
                  </div>
                </div>

                {unread > 0 && (
                  <span
                    style={{
                      minWidth: 22,
                      height: 22,
                      padding: '0 6px',
                      borderRadius: 999,
                      background: 'var(--danger)',
                      color: '#fff',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {unread}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
