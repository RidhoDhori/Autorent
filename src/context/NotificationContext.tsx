import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AppNotification } from '../types';
import { NotificationApi } from '../lib/api';
import { auth } from '../lib/firebase';

interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  toasts: AppNotification[];
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  pushNotification: (notif: { type: AppNotification['type']; title: string; message: string; metadata?: any }) => Promise<void>;
  dismissToast: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<AppNotification[]>([]);

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await NotificationApi.getAll();
      if (Array.isArray(data)) {
        const unique = data.filter((item, index, self) => 
          index === self.findIndex((t) => t.id === item.id)
        );
        setNotifications(unique);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Switching account: drop the previous user's notifications immediately, then load the new user's
  useEffect(() => {
    const unsub = auth.onAuthStateChanged(() => {
      setNotifications([]);
      setToasts([]);
      refreshNotifications();
    });
    return () => unsub();
  }, [refreshNotifications]);

  useEffect(() => {
    refreshNotifications();
    // Optional periodic refresh
    const interval = setInterval(refreshNotifications, 15000);
    return () => clearInterval(interval);
  }, [refreshNotifications]);

  const markAsRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    await NotificationApi.markAsRead(id);
  };

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await NotificationApi.markAllAsRead();
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const pushNotification = async (notifData: {
    type: AppNotification['type'];
    title: string;
    message: string;
    metadata?: any;
  }) => {
    const created = await NotificationApi.createNotification(notifData);
    const item: AppNotification = created || {
      id: `local-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      type: notifData.type,
      title: notifData.title,
      message: notifData.message,
      timestamp: new Date().toISOString(),
      read: false,
      metadata: notifData.metadata,
    };

    setNotifications((prev) => {
      const exists = prev.some((n) => n.id === item.id);
      if (exists) return prev;
      return [item, ...prev];
    });

    // Push into active Toast banners
    setToasts((prev) => {
      const exists = prev.some((t) => t.id === item.id);
      if (exists) return prev;
      return [item, ...prev];
    });

    // Auto dismiss after 5 seconds
    setTimeout(() => {
      dismissToast(item.id);
    }, 5000);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        toasts,
        refreshNotifications,
        markAsRead,
        markAllAsRead,
        pushNotification,
        dismissToast,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
