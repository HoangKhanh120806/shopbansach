import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { notificationService } from '../services/notificationService';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const NotificationContext = createContext({
  notifications: [],
  unreadCount: 0,
  loading: false,
});

export function NotificationProvider({ children }) {
  const { firebaseUser } = useAuth();
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const seenIdsRef = useRef(new Set());
  const sessionStartRef = useRef(Date.now());

  useEffect(() => {
    if (!firebaseUser?.uid) {
      setNotifications([]);
      seenIdsRef.current = new Set();
      return;
    }

    setLoading(true);
    sessionStartRef.current = Date.now();
    const unsub = notificationService.subscribeNotifications(
      firebaseUser.uid,
      (list) => {
        for (const n of list) {
          if (
            !n.isRead &&
            !seenIdsRef.current.has(n.id) &&
            (n.createdAt || 0) > sessionStartRef.current
          ) {
            showToast(`${n.title}: ${n.message}`, 'info');
          }
          seenIdsRef.current.add(n.id);
        }
        setNotifications(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [firebaseUser?.uid, showToast]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, loading }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
