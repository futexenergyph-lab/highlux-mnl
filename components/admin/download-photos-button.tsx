"use client";
import * as React from "react";
import { Check, Download, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { btnOutline } from "./ui";

/**
 * Saves every product photo at full stored quality (the watermarked upload, up to 2000px).
 * Phones get the share sheet ("Save images" → Photos/Gallery); elsewhere each file downloads.
 */
/** Fetches every photo (full stored quality) and saves them: share sheet on phones, file downloads elsewhere. */
export async function downloadPhotos(images: { url: string }[], name: string, opts: { clean?: boolean; onWatermarked?: (n: number) => void } = {}): Promise<"done" | "cancelled"> {
  let watermarked = 0;
  const files = await Promise.all(
    images.map(async (im, i) => {
      const res = await fetch(`/api/admin/photo?url=${encodeURIComponent(im.url)}${opts.clean ? "&clean=1" : ""}`);
      if (!res.ok) throw new Error("fetch failed");
      if (opts.clean && res.headers.get("x-clean") !== "1") watermarked++;
      const blob = await res.blob();
      const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : blob.type.includes("svg") ? "svg" : "jpg";
      return new File([blob], `${name}-${opts.clean ? "clean-" : ""}${String(i + 1).padStart(2, "0")}.${ext}`, { type: blob.type || "image/jpeg" });
    }),
  );
  if (watermarked) opts.onWatermarked?.(watermarked);
  return saveFiles(files);
}

/** Saves files: share sheet on phones ("Save image" → Photos/Gallery), plain downloads elsewhere. */
export async function saveFiles(files: File[]): Promise<"done" | "cancelled"> {
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return "done";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
      // Preparing many files takes a while, so the phone no longer counts it as "just tapped" and refuses the
      // share screen. Ask for one more tap: a fresh tap may open it, with "Save N Images".
      if ((e as Error).name === "NotAllowedError") return tapToShare(files);
    }
  }
  return downloadEach(files);
}

async function downloadEach(files: File[]): Promise<"done"> {
  for (const f of files) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    await new Promise((r) => setTimeout(r, 250));
  }
  return "done";
}

/** A small "ready — tap to save" popup whose button opens the phone's share screen (Save Images). */
function tapToShare(files: File[]): Promise<"done" | "cancelled"> {
  return new Promise((resolve) => {
    const wrap = document.createElement("div");
    wrap.setAttribute("role", "dialog");
    wrap.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.5);padding:16px";
    const box = document.createElement("div");
    box.style.cssText = "width:100%;max-width:380px;background:#fff;border:1px solid #d8c79f;padding:20px;font-family:inherit;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.25)";
    const n = files.length;
    box.innerHTML = `<p style="font-size:18px;color:#141210;margin:0 0 4px">${n} ${n === 1 ? "picture is" : "pictures are"} ready</p><p style="font-size:13px;color:#6b665e;margin:0 0 16px">Tap below, then choose <b>Save ${n === 1 ? "Image" : `${n} Images`}</b>.</p>`;
    const go = document.createElement("button");
    go.type = "button";
    go.textContent = `Save ${n} ${n === 1 ? "picture" : "pictures"}`;
    go.style.cssText = "display:block;width:100%;height:48px;background:#b08d3e;color:#141210;font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:13px;border:0";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancel";
    cancel.style.cssText = "display:block;width:100%;height:40px;margin-top:8px;background:none;border:0;color:#6b665e;font-size:13px";
    box.append(go, cancel);
    wrap.append(box);
    document.body.append(wrap);
    const close = (r: "done" | "cancelled") => {
      wrap.remove();
      resolve(r);
    };
    cancel.onclick = () => close("cancelled");
    go.onclick = async () => {
      try {
        await navigator.share({ files });
        close("done");
      } catch (e) {
        if ((e as Error).name === "AbortError") return close("cancelled");
        wrap.remove();
        resolve(await downloadEach(files));
      }
    };
  });
}

/** Square listing cover without watermark (whole piece centred). Reports if only a watermarked photo existed. */
export async function downloadCover(productId: string, name: string, onWatermarked?: () => void): Promise<"done" | "cancelled"> {
  const res = await fetch(`/api/admin/banner?id=${encodeURIComponent(productId)}&type=cover`);
  if (!res.ok) throw new Error("cover failed");
  if (res.headers.get("x-clean") !== "1") onWatermarked?.();
  return saveFiles([new File([await res.blob()], `${name}-cover.jpg`, { type: "image/jpeg" })]);
}

/** Builds a banner JPEG for a product ("was": 9:16 Was Price, "sale": square Sale Price) and saves it. */
export async function downloadBanner(productId: string, name: string, type: "was" | "sale" | "fbad"): Promise<"done" | "cancelled"> {
  const res = await fetch(`/api/admin/banner?id=${encodeURIComponent(productId)}&type=${type}`);
  if (!res.ok) throw new Error("banner failed");
  return saveFiles([new File([await res.blob()], type === "fbad" ? `${name}-facebook-ad.jpg` : `${name}-${type}-banner.jpg`, { type: "image/jpeg" })]);
}

export function DownloadPhotosButton({ images, name }: { images: { url: string }[]; name: string }) {
  const [state, setState] = React.useState<"idle" | "busy" | "done" | "error">("idle");
  const run = async () => {
    setState("busy");
    try {
      const r = await downloadPhotos(images, name);
      if (r === "cancelled") return setState("idle");
      setState("done");
    } catch {
      setState("error");
    }
    setTimeout(() => setState("idle"), 3000);
  };
  return (
    <button type="button" onClick={run} disabled={state === "busy" || !images.length} className={cn(btnOutline, "w-full sm:w-auto")}>
      {state === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : state === "done" ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
      {state === "busy" ? `Preparing ${images.length} photos…` : state === "done" ? "Photos saved" : state === "error" ? "Couldn't download — try again" : `Download photos (${images.length})`}
    </button>
  );
}
