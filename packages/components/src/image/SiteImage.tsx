'use client';

/**
 * 图片组件。本地打包图和远程地址都能用。
 * 有缩略图时先铺缩略图，原图 onLoad 后再淡入。
 */
import { isRemoteUrl, joinClass } from '@micro-ky/utils';
import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import styles from './SiteImage.module.css';

export type SiteImageSource = string | { src: string; thumb?: string };

/** 取出原图地址。字符串、远程链接都原样使用。 */
function fullUrl(src: SiteImageSource) {
  return (typeof src === 'string' ? src : src.src).trim();
}

/** 取出缩略图地址。调用方传入的地址优先，没有则用 src 上的 thumb。 */
function thumbUrl(src: SiteImageSource, thumb?: string) {
  const fromProp = thumb?.trim();
  if (fromProp) return fromProp;
  if (typeof src === 'string') return undefined;
  const fromSrc = src.thumb?.trim();
  return fromSrc || undefined;
}

export type SiteImageProps = {
  src: SiteImageSource;
  alt: string;
  /** 外层盒子的类名，用来定宽高、圆角。 */
  className?: string | undefined;
  /** 图片本身的类名。缩略图和原图都会带上，可改 object-fit 等。 */
  imgClassName?: string | undefined;
  /** 缩略图地址。远程大图把缩小后的地址传这里。 */
  thumb?: string | undefined;
} & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt' | 'className'>;

/** 先铺缩略图，原图加载完再显示。src 换成新地址会重新走一遍。 */
export function SiteImage({
  src,
  alt,
  className,
  imgClassName,
  thumb,
  onLoad,
  loading,
  decoding,
  ...rest
}: SiteImageProps) {
  const full = fullUrl(src);
  const preview = thumbUrl(src, thumb);
  const [ready, setReady] = useState(!preview);

  useEffect(() => {
    setReady(!preview);
  }, [full, preview]);

  const imageClass = joinClass(styles.img, imgClassName);

  return (
    <span className={joinClass(styles.wrap, className)}>
      {preview ? (
        <img className={joinClass(imageClass, styles.thumb)} src={preview} alt='' aria-hidden />
      ) : null}
      {full ? (
        <img
          {...rest}
          className={joinClass(imageClass, ready || !preview ? styles.fullReady : styles.full)}
          src={full}
          alt={alt}
          decoding={decoding ?? 'async'}
          loading={loading ?? (isRemoteUrl(full) ? 'lazy' : undefined)}
          onLoad={(event) => {
            setReady(true);
            onLoad?.(event);
          }}
        />
      ) : null}
    </span>
  );
}
