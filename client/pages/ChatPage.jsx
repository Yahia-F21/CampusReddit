import { useSearchParams } from 'react-router-dom';
import ChatPanel from '../components/ChatPanel';

export default function ChatPage() {
  const [searchParams] = useSearchParams();
  const initialConversationId = searchParams.get('conversation');

  return (
    <main className="chat-page">
      <ChatPanel initialConversationId={initialConversationId} />
    </main>
  );
}
