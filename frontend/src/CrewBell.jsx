import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch, formatDate } from "./portal";

function CrewBell() {
  const navigate = useNavigate();
  const wrapRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);

  async function load() {
    try {
      const result = await apiFetch("/crew/notifications");
      setItems(result.notifications);
      setUnread(result.unread);
    } catch {
      // The bell stays quiet if the server is not reachable.
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    function closeOutside(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", closeOutside);
    return () => document.removeEventListener("mousedown", closeOutside);
  }, []);

  async function toggle() {
    const opening = !open;
    setOpen(opening);

    if (opening && unread > 0) {
      try {
        await apiFetch("/crew/notifications/read", { method: "POST" });
        setUnread(0);
        setItems((list) => list.map((n) => ({ ...n, is_read: true })));
      } catch {
        // Ignore, it will retry the next time the bell is opened.
      }
    }
  }

  return (
    <div className="bell-wrap" ref={wrapRef}>
      <button
        type="button"
        className="bell-button"
        onClick={toggle}
        aria-label="Notifications"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9a6 6 0 0 1 12 0c0 6 2 7.5 2 7.5H4S6 15 6 9Z" />
          <path d="M10 20a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && <span className="bell-badge">{unread}</span>}
      </button>

      {open && (
        <div className="bell-dropdown">
          <div className="bell-dropdown-title">Notifications</div>

          {items.length === 0 ? (
            <p className="bell-empty">No notifications yet.</p>
          ) : (
            items.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`bell-item${item.is_read ? "" : " unread"}`}
                onClick={() => {
                  setOpen(false);
                  navigate("/crew");
                }}
              >
                <strong>{item.message}</strong>
                <span>{formatDate(item.created_at)}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default CrewBell;