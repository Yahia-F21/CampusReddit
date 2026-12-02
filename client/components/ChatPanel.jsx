import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { useAuth } from '../contexts/AuthContext';
import { API_BASE_URL } from '../services/apiClient';
import * as chatService from '../services/chatService';
import * as userService from '../services/userService';
import '../styles/Chat.css';

function getSocketOrigin() {
  try {
    return new URL(API_BASE_URL, window.location.origin).origin;
  } catch {
    return window.location.origin;
  }
}

/**
 * Private Chat Inbox & Live Socket.IO Conversation View (Member 4 bonus).
 */
export default function ChatPanel({ initialConversationId = null }) {
  const { user: currentUser, token } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [directoryUsers, setDirectoryUsers] = useState([]);
  const [userFilter, setUserFilter] = useState('');
  const [activeId, setActiveId] = useState(initialConversationId);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [typingUser, setTypingUser] = useState(false);
  const [error, setError] = useState('');

  const socketRef = useRef(null);
  const activeIdRef = useRef(activeId);
  const bottomRef = useRef(null);
  activeIdRef.current = activeId;

  function otherParticipant(conv) {
    return (conv.participantIds || []).find(
      (p) => String(p._id) !== String(currentUser?._id)
    );
  }

  // Load inbox conversations whenever logged-in user changes
  useEffect(() => {
    if (!currentUser?._id) return;
    chatService
      .getConversations()
      .then((data) => {
        const list = data.conversations || [];
        setConversations(list);
        setActiveId((prev) => {
          if (initialConversationId && list.some((c) => c._id === initialConversationId)) {
            return initialConversationId;
          }
          if (prev && list.some((c) => c._id === prev)) {
            return prev;
          }
          return list[0]?._id || null;
        });
      })
      .catch((err) => setError(err.message));
  }, [currentUser?._id, initialConversationId]);

  // Load searchable user directory for starting new DMs
  useEffect(() => {
    if (!currentUser?._id) return;
    let active = true;
    const timer = setTimeout(() => {
      userService
        .listUsers({ q: userFilter.trim(), limit: 15 })
        .then((data) => {
          if (active) setDirectoryUsers(data.users || []);
        })
        .catch(() => {});
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [currentUser?._id, userFilter]);

  // Connect authenticated Socket.IO client
  useEffect(() => {
    if (!currentUser?._id || !token) return undefined;

    const socket = io(getSocketOrigin(), {
      auth: { token },
    });
    socketRef.current = socket;

    socket.on('message:new', ({ conversationId, message }) => {
      setConversations((prev) =>
        prev.map((c) =>
          c._id === conversationId
            ? { ...c, lastMessageText: message.content, lastMessageAt: message.createdAt }
            : c
        )
      );

      if (conversationId === activeIdRef.current) {
        setMessages((prev) =>
          prev.some((m) => m._id === message._id) ? prev : [...prev, message]
        );
      }
    });

    socket.on('typing:start', ({ conversationId, userId }) => {
      if (conversationId === activeIdRef.current && userId !== currentUser._id) {
        setTypingUser(true);
      }
    });

    socket.on('typing:stop', ({ conversationId, userId }) => {
      if (conversationId === activeIdRef.current && userId !== currentUser._id) {
        setTypingUser(false);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [currentUser?._id, token]);

  // Load messages for selected conversation and join its Socket room
  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    setTypingUser(false);

    chatService
      .getMessages(activeId)
      .then((data) => {
        setMessages(data.messages || []);
      })
      .catch((err) => setError(err.message));

    if (socketRef.current) {
      socketRef.current.emit('conversation:join', { conversationId: activeId });
    }
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function handleStartChat(recipientId) {
    setError('');
    try {
      const { conversation } = await chatService.startConversation(recipientId);
      setConversations((prev) =>
        prev.some((c) => c._id === conversation._id) ? prev : [conversation, ...prev]
      );
      setActiveId(conversation._id);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !activeId) return;

    setDraft('');
    socketRef.current?.emit('typing:stop', { conversationId: activeId });

    try {
      const { message } = await chatService.sendMessage(activeId, trimmed);
      setMessages((prev) =>
        prev.some((m) => m._id === message._id) ? prev : [...prev, message]
      );
    } catch (err) {
      setError(err.message);
    }
  }

  const activeConversation = conversations.find((c) => c._id === activeId);
  const peer = activeConversation ? otherParticipant(activeConversation) : null;

  return (
    <div className="chat-shell">
      <aside className="chat-sidebar">
        <div className="chat-sidebar-head">Private Chat Inbox</div>
        <div className="chat-directory-box">
          <div className="chat-directory-label">START DM WITH STUDENT</div>
          <input
            type="search"
            className="chat-search-input"
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            placeholder="Filter users by name..."
            aria-label="Filter users to message"
          />
          <div className="chat-user-chips">
            {directoryUsers.length === 0 ? (
              <span className="cr-muted">No matching users</span>
            ) : (
              directoryUsers.map((u) => (
                <button
                  key={u._id}
                  type="button"
                  className="chat-user-chip"
                  onClick={() => handleStartChat(u._id)}
                >
                  + u/{u.username}
                </button>
              ))
            )}
          </div>
        </div>

        <div className="chat-list">
          {conversations.length === 0 ? (
            <p className="cr-muted" style={{ padding: 14 }}>
              No chats yet. Click a student above to start messaging!
            </p>
          ) : (
            conversations.map((conv) => {
              const other = otherParticipant(conv);
              return (
                <button
                  key={conv._id}
                  type="button"
                  className={`chat-item ${conv._id === activeId ? 'active' : ''}`}
                  onClick={() => setActiveId(conv._id)}
                >
                  <div className="chat-item-name">u/{other?.username || 'student'}</div>
                  <div className="chat-item-preview">
                    {conv.lastMessageText || 'No messages yet'}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      <section className="chat-main">
        <div className="chat-header">
          <span>
            {peer ? (
              <>
                Chat with{' '}
                <Link to={`/users/${peer._id}`} className="chat-peer-link">
                  u/{peer.username}
                </Link>
              </>
            ) : (
              'Select a conversation'
            )}
          </span>
          {typingUser && (
            <span style={{ fontSize: 12, color: 'var(--reddit-blue)' }}>typing...</span>
          )}
        </div>

        {error && (
          <div className="alert alert-error" style={{ margin: 10 }}>
            {error}
          </div>
        )}

        <div className="chat-messages">
          {messages.map((msg) => {
            const senderId = typeof msg.senderId === 'object' ? msg.senderId._id : msg.senderId;
            const senderName = typeof msg.senderId === 'object' ? msg.senderId.username : 'student';
            const mine = String(senderId) === String(currentUser?._id);
            return (
              <div key={msg._id} className={`msg-bubble ${mine ? 'mine' : ''}`}>
                <div className="msg-meta">u/{senderName}</div>
                <div>{msg.content}</div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {activeId && (
          <form className="chat-input-bar" onSubmit={handleSend}>
            <input
              type="text"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                socketRef.current?.emit(e.target.value ? 'typing:start' : 'typing:stop', {
                  conversationId: activeId,
                });
              }}
              placeholder="Write a private message..."
            />
            <button type="submit" className="cr-btn-reddit">
              Send
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
