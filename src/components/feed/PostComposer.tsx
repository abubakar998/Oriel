"use client";

import { useRef, useState } from "react";
import Avatar from "./Avatar";
import { createClient } from "@/lib/supabase/client";
import { prepareImage, MAX_UPLOAD_BYTES } from "@/lib/image";
import type { AuthorSummary, Post, Visibility } from "@/lib/types";

export default function PostComposer({
  user,
  onCreated,
}: {
  user: AuthorSummary;
  onCreated: (post: Post) => void;
}) {
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  function showPreview(f: File | null) {
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return f ? URL.createObjectURL(f) : null;
    });
  }

  async function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    setError(null);
    if (!picked) {
      clearImage();
      return;
    }

    setPreparing(true);
    try {
      // Downscale first: a 12MP photo becomes a few hundred KB, so the size cap
      // only rejects what genuinely cannot be shrunk (e.g. a huge animated GIF).
      const ready = await prepareImage(picked);
      if (ready.size > MAX_UPLOAD_BYTES) {
        setError("Image must be 5MB or smaller");
        clearImage();
        return;
      }
      setFile(ready);
      showPreview(ready);
    } finally {
      setPreparing(false);
    }
  }

  function clearImage() {
    setFile(null);
    showPreview(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function uploadImage(f: File): Promise<string> {
    const res = await fetch("/api/uploads/signed-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: f.name, contentType: f.type }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Upload failed");

    const supabase = createClient();
    const { error: upErr } = await supabase.storage
      .from(data.bucket)
      .uploadToSignedUrl(data.path, data.token, f, { contentType: f.type });
    if (upErr) throw new Error(upErr.message);
    return data.path as string;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!content.trim() && !file) {
      setError("Add some text or an image");
      return;
    }
    setSubmitting(true);
    try {
      let imagePath: string | null = null;
      if (file) imagePath = await uploadImage(file);

      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim(), imagePath, visibility }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to post");
        return;
      }
      onCreated(data as Post);
      setContent("");
      clearImage();
      setVisibility("public");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="_feed_inner_text_area _b_radious6 _padd_t24 _mar_b16">
      <form onSubmit={handleSubmit}>
        <div className="_feed_inner_text_area_box _padd_r24 _padd_l24">
          <div className="_feed_inner_text_area_box_image">
            <Avatar author={user} className="_txt_img" size={40} />
          </div>
          <div className="_feed_inner_text_area_box_form" style={{ flex: 1 }}>
            <textarea
              className="form-control _textarea"
              placeholder="Write something ..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={2}
            />
          </div>
        </div>

        {preview && (
          <div className="_padd_r24 _padd_l24" style={{ marginTop: 12 }}>
            <div style={{ position: "relative", display: "inline-block" }}>
              <img
                src={preview}
                alt="Preview"
                style={{ maxWidth: "100%", borderRadius: 8, maxHeight: 320 }}
              />
              <button
                type="button"
                onClick={clearImage}
                aria-label="Remove image"
                style={{
                  position: "absolute",
                  top: 8,
                  right: 8,
                  background: "rgba(0,0,0,0.6)",
                  color: "#fff",
                  border: "none",
                  borderRadius: "50%",
                  width: 28,
                  height: 28,
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>
          </div>
        )}

        {error && <p className="_app_error _padd_r24 _padd_l24">{error}</p>}

        <div className="_feed_inner_text_area_bottom _padd_r24 _padd_l24">
          <div className="_feed_inner_text_area_item">
            <div className="_feed_inner_text_area_bottom_photo _feed_common">
              <button
                type="button"
                className="_feed_inner_text_area_bottom_photo_link"
                onClick={() => fileInput.current?.click()}
                disabled={preparing}
              >
                <span className="_feed_inner_text_area_bottom_photo_iamge _mar_img">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    fill="none"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fill="#666"
                      d="M13.916 0c3.109 0 5.18 2.429 5.18 5.914v8.17c0 3.486-2.072 5.916-5.18 5.916H5.999C2.89 20 .827 17.572.827 14.085v-8.17C.827 2.43 2.897 0 6 0h7.917zm0 1.504H5.999c-2.321 0-3.799 1.735-3.799 4.41v8.17c0 2.68 1.472 4.412 3.799 4.412h7.917c2.328 0 3.807-1.734 3.807-4.411v-8.17c0-2.678-1.478-4.411-3.807-4.411z"
                    />
                  </svg>
                </span>
                {preparing ? "Optimizing…" : "Insert Photo"}
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={pickFile}
                hidden
              />
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <select
              className="form-select"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as Visibility)}
              aria-label="Post visibility"
              style={{ width: "auto" }}
            >
              <option value="public">🌐 Public</option>
              <option value="private">🔒 Private</option>
            </select>

            <div className="_feed_inner_text_area_btn">
              <button
                type="submit"
                className="_feed_inner_text_area_btn_link"
                disabled={submitting || preparing}
              >
                {submitting ? (
                  <span className="_app_spinner" />
                ) : (
                  <span>Post</span>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
