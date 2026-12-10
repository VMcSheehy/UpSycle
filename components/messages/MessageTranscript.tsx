import { formatDate } from "@/lib/format";
import { ReportButton } from "@/components/messages/ThreadActions";

export interface TranscriptMessage {
  id: string;
  senderId: string;
  staffPost: boolean;
  body: string;
  maskNotice: string | null;
  createdAt: Date;
  attachments: { id: string; contentType: string }[];
  originalBody?: string | null;
}

export function MessageTranscript({
  messages,
  viewerId,
  names,
  showOriginal,
  canReport,
}: {
  messages: TranscriptMessage[];
  viewerId: string | null;
  names: Record<string, string>;
  showOriginal?: boolean;
  canReport?: boolean;
}) {
  if (messages.length === 0) {
    return <p className="text-[0.88rem] font-light text-[#ECB7A9]">No notes yet.</p>;
  }
  return (
    <ol className="flex flex-col gap-5">
      {messages.map((message) => {
        const mine = viewerId === message.senderId && !message.staffPost;
        const name = message.staffPost ? "UpSycle" : names[message.senderId] ?? "Member";
        return (
          <li key={message.id} className="border border-[#C78A6E]/30 bg-[#000000] px-5 py-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[0.62rem] uppercase tracking-[0.14em] text-[#D9A188]">{name}</span>
              <time className="text-[0.68rem] text-[#ECB7A9]" dateTime={message.createdAt.toISOString()}>
                {formatDate(message.createdAt)}
              </time>
            </div>
            <p className="whitespace-pre-line text-[0.95rem] font-light leading-relaxed text-[#FFEBE4]">{message.body}</p>
            {message.attachments.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-3">
                {message.attachments.map((attachment) => (
                  // eslint-disable-next-line @next/next/no-img-element -- attachment route redirects to a signed or demo image
                  <img
                    key={attachment.id}
                    src={`/api/messages/attachments/${attachment.id}`}
                    alt="Reference image"
                    className="h-28 w-28 border border-[#C78A6E]/40 object-cover"
                  />
                ))}
              </div>
            ) : null}
            {mine && message.maskNotice ? (
              <p className="mt-4 border border-[#C78A6E] px-3 py-3 text-[0.84rem] font-light leading-relaxed text-[#FFEBE4]">
                {message.maskNotice}
              </p>
            ) : null}
            {showOriginal && message.originalBody ? (
              <div className="mt-4 border-t border-[#C78A6E]/30 pt-3">
                <div className="mb-1 text-[0.62rem] uppercase tracking-[0.14em] text-[#C78A6E]">Original, for review</div>
                <p className="whitespace-pre-line text-[0.85rem] font-light leading-relaxed text-[#FFFFFF]">
                  {message.originalBody}
                </p>
              </div>
            ) : null}
            {canReport && viewerId && message.senderId !== viewerId ? (
              <div className="mt-3">
                <ReportButton messageId={message.id} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
