"use client";

/**
 * 读子应用内部路径。
 * 自己 pushState 走 mf:route；浏览器前进后退走 popstate；
 * 主应用 Next 切页时 hostPathname 变了，再从 location 对一次。
 */
import { useEffect, useState } from "react";
import { getInnerPath } from "./path-route";

/** 读去掉 basename 之后的子应用内部路径。 */
export function useInnerPath(basename: string, hostPathname?: string) {
  const [path, setPath] = useState(() => {
    if (typeof window === "undefined") return "/";
    return getInnerPath(window.location.pathname, basename);
  });

  useEffect(() => {
    /** 地址变化时，把内部路径重新算一遍。 */
    const sync = () => setPath(getInnerPath(window.location.pathname, basename));
    sync();
    window.addEventListener("popstate", sync);
    window.addEventListener("mf:route", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("mf:route", sync);
    };
  }, [basename, hostPathname]);

  return path;
}
