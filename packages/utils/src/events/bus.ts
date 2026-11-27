import { createEmitter } from "./emitter";

/** 非成功 HTTP 状态。订阅方决定弹 toast，请求函数不碰界面。 */
export interface HttpErrorEvent {
  status: number;
  url: string;
}

/** 退出登录。expired 来自 401，manual 来自界面主动退出。 */
export interface LogoutEvent {
  reason: "expired" | "manual";
}

export interface AppEvents {
  "http:error": HttpErrorEvent;
  "auth:logout": LogoutEvent;
}

/** 主子应用共用的事件总线，随 @micro-ky/utils 做 MF 单例。 */
export const appEvents = createEmitter<AppEvents>();
