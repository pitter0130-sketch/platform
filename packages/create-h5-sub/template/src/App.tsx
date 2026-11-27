/**
 * 联邦暴露的同步入口。只挂一个异步壳，react-router 和页面留在 remote-shell。
 * 主应用的导航、主题、语言可以先画出来。
 */
import { lazy } from "react";
import type { RemoteAppProps } from "@micro-ky/utils";

const RemoteShell = lazy(
  () => import(/* webpackChunkName: "shell", webpackFetchPriority: "high" */ "@/remote-shell"),
);

/**
 * 联邦暴露的同步入口：渲染异步壳。主应用 loadRemote 与独立打开都走这里。
 * 直接由外层（主应用 RemoteLoader 或独立运行 bootstrap）提供 Suspense，避免内层 fallback={null} 闪白屏。
 * @param props.basename - 路由 basename（主应用为 `/{key}`，独立打开为 `/`）
 * @param props.pathname - 当前完整路径，供壳内路由同步
 */
export default function App(props: RemoteAppProps) {
  return <RemoteShell {...props} />;
}
