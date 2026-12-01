import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from '../api/client.js';

const SOCKET_URL = import.meta.env.VITE_API_URL || '';

/**
 * Private Chat Inbox & Live Socket.IO Conversation View (Member 4 bonus).
 */
export default function ChatPanel({ users, currentUser, auth }) {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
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
      (p) => String(p._id) !== String(currentUser._id)
    );
  }

  // Load inbox conversations whenever logged-in user switches
  useEffect(() => {
    setActiveId(null);
    setMessages([]);
    api
      .getConversations(auth)
      .then((data) => {
        setConversations(data.conversations || []);
        if (data.conversations?.length) {
          setActiveId(data.conversations[0]._id);
        }
      })
      .catch((err) => setError(err.message));
  }, [currentUser._id]);

  // Connect authenticated Socket.IO client
  useEffect(() => {
    const socket = io(SOCKET_URL, {
      auth: auth.token ? { token: auth.token } : { devUserId: auth.devUserId },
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
  }, [currentUser._id, auth.token, auth.devUserId]);

  // Load messages for selected conversation and join its Socket room
  useEffect(() => {
    if (!activeId) return;
    setTypingUser(false);

    api
      .getMessages(activeId, auth)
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
      const { conversation } = await api.startConversation(recipientId, auth);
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
      const { message } = await api.sendMessage(activeId, trimmed, auth);
      setMessages((prev) =>
        prev.some((m) => m._id === message._id) ? prev : [...prev, message]
      );
    } catch (err) {
      setError(err.message);
    }
  }

  const classmates = users.filter((u) => String(u._id) !== String(currentUser._id));
  const activeConversation = conversations.find((c) => c._id === activeId);
  const peer = activeConversation ? otherParticipant(activeConversation) : null;

  return (
    <div className="chat-shell">
      <aside className="chat-sidebar">
        <div className="chat-sidebar-head">Private Chat Inbox</div>
        <div style={{ padding: '8px 12px', borderBottom: '1px solid #edeff1' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#787c7e', marginBottom: 4 }}>
            START DM WITH CLASSMATE
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {classmates.map((u) => (
              <button
                key={u._id}
                type="button"
                className="btn-ghost"
                style={{ padding: '3px 10px', fontSize: 12 }}
                onClick={() => handleStartChat(u._id)}
              >
                + u/{u.username}
              </button>
            ))}
          </div>
        </div>

        <div className="chat-list">
          {conversations.length === 0 ? (
            <p style={{ padding: 14, color: '#787c7e', fontSize: 13 }}>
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
                  <div style={{ fontWeight: 700 }}>u/{other?.username || 'student'}</div>
                  <div style={{ fontSize: 12, color: '#787c7e', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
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
          <span>{peer ? `Chat with u/${peer.username}` : 'Select a conversation'}</span>
          {typingUser && <span style={{ fontSize: 12, color: '#0079d3' }}>typing...</span>}
        </div>

        {error && <div className="error-banner" style={{ margin: 10 }}>{error}</div>}

        <div className="chat-messages">
          {messages.map((msg) => {
            const senderId = typeof msg.senderId === 'object' ? msg.senderId._id : msg.senderId;
            const senderName = typeof msg.senderId === 'object' ? msg.senderId.username : 'student';
            const mine = String(senderId) === String(currentUser._id);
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
            <button type="submit" className="btn-reddit">Send</button>
          </form>
        )}
      </section>
    </div>
  );
}
