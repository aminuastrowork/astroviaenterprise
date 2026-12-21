"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lock, MessageSquare, Paperclip, Upload, Download } from "lucide-react";

export interface CommentItem {
  id: string;
  visibility: string;
  body: string;
  createdAt: string;
  author: {
    id: string;
    name: string;
    role: string;
  };
}

export interface AttachmentItem {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  uploadedBy: {
    id: string;
    name: string;
  };
}

export function TicketThreadAndAttachments({
  ticketId,
  isStaff,
  initialComments,
  initialAttachments,
}: {
  ticketId: string;
  isStaff: boolean;
  initialComments: CommentItem[];
  initialAttachments: AttachmentItem[];
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState<"PUBLIC" | "INTERNAL">("PUBLIC");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [postingComment, setPostingComment] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    setCommentError(null);
    setPostingComment(true);

    try {
      const res = await fetch(`/api/tickets/${ticketId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body,
          visibility: isStaff ? visibility : "PUBLIC",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCommentError(data.error ?? "Could not post comment");
      } else {
        setBody("");
        router.refresh();
      }
    } catch {
      setCommentError("Network error while posting reply");
    } finally {
      setPostingComment(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/tickets/${ticketId}/attachments`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error ?? "Upload failed");
      } else {
        router.refresh();
      }
    } catch {
      setUploadError("Network error uploading evidence");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-6">
      {/* Attachments */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Paperclip className="h-4 w-4 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-900">
              Evidence &amp; Screenshots ({initialAttachments.length})
            </h2>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Uploading..." : "Attach PNG/JPG/PDF (max 5 MB)"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              className="hidden"
              disabled={uploading}
              onChange={handleFileUpload}
            />
          </label>
        </div>

        {uploadError && (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {uploadError}
          </p>
        )}

        {initialAttachments.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            No supporting screenshots or appeal confirmation PDFs uploaded yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100">
            {initialAttachments.map((att) => (
              <li
                key={att.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-slate-800">{att.originalName}</div>
                  <div className="text-xs text-slate-500">
                    {(att.sizeBytes / 1024).toFixed(1)} KB · Uploaded by {att.uploadedBy.name}
                  </div>
                </div>
                <a
                  href={`/api/attachments/${att.id}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Comments Thread */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-900">
            Case Updates &amp; Communication ({initialComments.length})
          </h2>
        </div>

        <div className="mt-4 space-y-3">
          {initialComments.length === 0 ? (
            <p className="text-sm text-slate-500">
              No updates posted yet. Add a note or update below.
            </p>
          ) : (
            initialComments.map((comment) => {
              const isInternal = comment.visibility === "INTERNAL";
              return (
                <div
                  key={comment.id}
                  className={`rounded-xl border p-4 ${
                    isInternal
                      ? "border-amber-200 bg-amber-50/70"
                      : "border-slate-200 bg-slate-50/60"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {comment.author.name}
                      </span>
                      <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
                        {comment.author.role}
                      </span>
                      {isInternal && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-900">
                          <Lock className="h-2.5 w-2.5" />
                          Internal Staff Note
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500">
                      {new Date(comment.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                    {comment.body}
                  </p>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handlePostComment} className="mt-5 border-t border-slate-100 pt-4">
          {commentError && (
            <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {commentError}
            </p>
          )}

          {isStaff && (
            <div className="mb-3 flex items-center gap-4 text-xs">
              <span className="font-medium text-slate-600">Visibility:</span>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="visibility"
                  checked={visibility === "PUBLIC"}
                  onChange={() => setVisibility("PUBLIC")}
                />
                <span className="text-slate-700">Public reply (visible to client)</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="visibility"
                  checked={visibility === "INTERNAL"}
                  onChange={() => setVisibility("INTERNAL")}
                />
                <span className="font-medium text-amber-800">Internal note (staff only)</span>
              </label>
            </div>
          )}

          <textarea
            rows={3}
            required
            minLength={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              isStaff && visibility === "INTERNAL"
                ? "Add an internal investigation or escalation note..."
                : "Write an update or question (do not include passwords or 2FA secrets)..."
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />

          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              disabled={postingComment}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {postingComment ? "Posting..." : "Post Update"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
