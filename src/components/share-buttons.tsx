"use client";

import { Icon } from "./icon";
import { useToast } from "./toast";

// "Share on X" opens X's composer with the text filled in; nothing posts until the person does.
export function ShareButtons({ path, text }: { path: string; text: string }) {
  const toast = useToast();

  function url() {
    return new URL(path, window.location.origin).toString();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      toast({ title: "Link copied" });
    } catch {
      toast({ title: "Couldn’t copy", message: "Copy the address from your browser’s address bar instead." });
    }
  }

  function shareOnX() {
    const intent = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url())}`;
    window.open(intent, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="su-btn su-btn-secondary su-btn-md" onClick={shareOnX}>
        <Icon name="share-2" size={18} />
        Share on X
      </button>
      <button type="button" className="su-btn su-btn-ghost su-btn-md" onClick={copy}>
        <Icon name="copy" size={18} />
        Copy link
      </button>
    </div>
  );
}
