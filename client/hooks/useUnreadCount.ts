import { useState, useEffect } from "react";
import { useAuth } from "./useAuth";

export const useUnreadCount = () => {
  const [unreadCount, setUnreadCount] = useState(0);
  const { token } = useAuth(); // Use consistent auth token

  useEffect(() => {
    if (!token) {
      setUnreadCount(0);
      return;
    }

    const fetchUnreadCount = async () => {
      try {

        const response = await fetch("/api/chat/unread-count", {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

        if (response.ok) {
          const data = await response.json();
          setUnreadCount(data.data.totalUnread || 0);
        }
      } catch (error) {
        console.error("Error fetching unread count:", error);
      }
    };

    fetchUnreadCount();

    // Poll for updates every 30 seconds
    const interval = setInterval(fetchUnreadCount, 30000);

    return () => clearInterval(interval);
  }, [token]); // Include token in dependencies

  return unreadCount;
};
