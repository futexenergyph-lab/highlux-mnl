import Image, { type ImageProps } from "next/image";
import { cn } from "@/lib/utils";

/** Product photos are shown without the watermark (via /api/img/clean); other images are unchanged. */
export function cleanSrc(url: string) {
  return url.includes("/product-media/") ? `/api/img/clean?u=${encodeURIComponent(url)}` : url;
}

/**
 * A product photo shown WITHOUT the watermark, with the watermarked copy laid invisibly on top:
 * saving the picture (long-press on phones, right-click on computers) saves the one with the logo.
 */
export function CleanImage({ src, className, style, alt, ...props }: ImageProps & { src: string }) {
  const watermarked = src.includes("/product-media/");
  return (
    <>
      <Image src={cleanSrc(src)} alt={alt} className={cn(className, watermarked && "pointer-events-none select-none")} style={style} {...props} />
      {watermarked && (
        <Image
          src={src}
          alt=""
          aria-hidden
          fill={props.fill}
          width={props.fill ? undefined : props.width}
          height={props.fill ? undefined : props.height}
          sizes={props.sizes}
          loading="lazy"
          className={cn(className, "z-[1] !opacity-0")}
          style={style}
        />
      )}
    </>
  );
}
