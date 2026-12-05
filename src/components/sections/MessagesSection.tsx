import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { usePresence } from "@/hooks/usePresence";
import { useThreads } from "@/hooks/useThreads";
import { useNavigation, useScreenState, useScreenTitle } from "@/contexts/NavigationContext";
import { ThreadList } from "@/components/messaging/ThreadList";
import { ChatView } from "@/components/messaging/ChatView";
import { AddressBook } from "@/components/messaging/AddressBook";

type View = "threads" | "chat" | "address-book";

const AGENT_RONIN_TITLE = "Agent Ronin";

export function MessagesSection() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const { level, userId, isMasterAdmin, isPreviewing } = usePermissions();
  const { setIsChatOpen, setTotalUnread, goBack } = useNavigation();
  const [screen, setScreen] = useScreenState<{ view: View; threadId: string | null }>("messages", { view: "threads", threadId: null });
  const view = screen.view;
  const activeThreadId = screen.threadId;
  const [searchQuery, setSearchQuery] = useState("");

  // When a master admin is previewing another user, show that user's threads
  // (RLS allows master_admin to read any thread). Otherwise use the real auth user.
  const currentUserId = (isPreviewing ? userId : user?.id) ?? null;
  usePresence(currentUserId);

  const { threads, loading, createDM, createGroup, deleteThread } = useThreads(currentUserId);

  // Sync isChatOpen with navigation context so AppShell can hide/show BottomNav
  useEffect(() => {
    setIsChatOpen(view === "chat");
    return () => setIsChatOpen(false);
  }, [view, setIsChatOpen]);

  // Sync total unread into NavigationContext so BottomNav badge stays accurate
  // without needing its own realtime subscription
  useEffect(() => {
    const total = threads.reduce((sum, t) => sum + t.unread_count, 0);
    setTotalUnread(total);
  }, [threads, setTotalUnread]);

  const activeThread = threads.find(t => t.id === activeThreadId);

  const handleSelectThread = (id: string) => {
    setScreen({ view: "chat", threadId: id });
  };

  const handleBack = () => {
    goBack();
  };

  const handleStartDM = async (contactId: string) => {
    if (!currentUserId) return;

    if (contactId === "agent-ronin") {
      // Always create a new AI thread — allows multiple named Ronin conversations
      const { data } = await supabase
        .from("chat_threads")
        .insert({
          type: "system_ai",
          title: AGENT_RONIN_TITLE,
          participant_ids: [currentUserId],
          created_by: currentUserId,
        })
        .select("id")
        .single();
      if (data) {
        setScreen({ view: "chat", threadId: data.id });
      }
      return;
    }

    const threadId = await createDM(contactId);
    if (threadId) {
      setScreen({ view: "chat", threadId });
    }
  };

  const handleCreateGroup = async (name: string, participantIds: string[]) => {
    if (!currentUserId) return;
    // Filter out agent-ronin sentinel — it has no real user ID
    const realParticipants = participantIds.filter(id => id !== "agent-ronin");
    const includesRonin = participantIds.includes("agent-ronin");

    const threadId = await createGroup(name, realParticipants);
    if (threadId && includesRonin) {
      // Mark thread as containing the AI agent so ChatView knows to route to edge fn
      await supabase
        .from("chat_threads")
        .update({ type: "system_ai" } as never)
        .eq("id", threadId);
    }
    if (threadId) {
      setScreen({ view: "chat", threadId });
    }
  };



  const isAgentThread = activeThread?.type === "system_ai" || activeThread?.title === AGENT_RONIN_TITLE;

  const getThreadTitle = () => {
    if (!activeThread) return "";
    if (activeThread.title) return activeThread.title;
    if (activeThread.type === "private") {
      const other = activeThread.participants.find(p => p.id !== currentUserId);
      return other?.full_name || (language === "es" ? "Chat privado" : "Private chat");
    }
    return activeThread.participants.map(p => p.full_name || "?").join(", ");
  };

  useScreenTitle(view === "chat" ? getThreadTitle() : view === "address-book" ? (language === "es" ? "Contactos" : "Contacts") : null);
  if (!currentUserId) return null;
  return (
    <div className={view === "chat" ? "overflow-hidden" : "animate-fade-in"} style={view === "chat" ? { height: "calc(100dvh - var(--app-header-h, 3.5rem) - var(--push-banner-h, 0px) - var(--preview-banner-h, 0px))" } : undefined}>
      {view === "threads" && (
        <ThreadList
          threads={threads}
          currentUserId={currentUserId}
          isAdmin={isMasterAdmin}
          activeThreadId={activeThreadId}
          onSelectThread={handleSelectThread}
          onNewChat={() => setScreen({ view: "address-book", threadId: null })}
          onDeleteThread={deleteThread}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />
      )}

      {view === "chat" && activeThread && (
        <ChatView
          threadId={activeThread.id}
          threadTitle={getThreadTitle()}
          threadType={activeThread.type}
          participants={activeThread.participants}
          currentUserId={currentUserId}
          isAdmin={isMasterAdmin}
          onBack={handleBack}
          isAgentThread={isAgentThread}
        />
      )}

      {view === "address-book" && (
        <AddressBook
          currentUserId={currentUserId}
          currentUserLevel={level}
          isMasterAdmin={isMasterAdmin}
          onBack={goBack}
          onStartDM={handleStartDM}
          onCreateGroup={handleCreateGroup}
        />
      )}
    </div>
  );
}
