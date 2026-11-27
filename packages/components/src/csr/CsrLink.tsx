"use client";

/**
 * 子应用内部链接。走 react-router 的 Link：普通点击不刷新，
 * 地址仍是 /activity/detail/...，刷新和新建标签能落到同一页。悬停可预取懒加载页。
 * 目标如果已经在历史栈前面，改成后退，这样过渡方向跟历史一致。
 */
import { useContext, type MouseEvent, type ReactNode } from "react";
import { Link, useNavigate, useResolvedPath } from "react-router";
import { PageHistoryContext } from "./page-history";

/** 子应用内部链接。普通点击不刷新；目标已在历史前面时改为后退。 */
export function CsrLink({
  to,
  children,
  className,
  onPrefetch,
}: {
  to: string;
  children: ReactNode;
  className?: string;
  onPrefetch?: () => void;
}) {
  const resolved = useResolvedPath(to);
  const navigate = useNavigate();
  const history = useContext(PageHistoryContext);

  /** 目标已经在历史栈里时拦截点击，改成后退对应的步数。 */
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (!history || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    const delta = history.deltaTo(resolved.pathname, resolved.search);
    if (delta == null) return;
    event.preventDefault();
    if (delta !== 0) navigate(delta);
  }

  return (
    <Link
      to={to}
      className={className}
      onClick={onClick}
      onPointerEnter={onPrefetch}
      onFocus={onPrefetch}
      onTouchStart={onPrefetch}
    >
      {children}
    </Link>
  );
}
