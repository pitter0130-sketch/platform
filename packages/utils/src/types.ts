/** 登录用户。id 稳定，name 仅展示。 */
export interface SessionUser {
  id: string;
  name: string;
}

/**
 * 登录态。token 给跨域 /api 用 Authorization，不要指望子域 cookie。
 * 读写走 authStore，不通过 props 下发。
 */
export interface Session {
  user: SessionUser;
  token: string;
}

/** 子应用 App 从主应用收到的挂载契约。登录和广播走 MobX 单例。 */
export interface RemoteAppProps {
  basename: string;
  /** 主应用当前 pathname，Next 切页时用来同步内部路由 */
  pathname?: string;
  /** 保活态下当前子应用是否处于激活可见状态，可用于暂停定时器/动画 */
  active?: boolean;
}
