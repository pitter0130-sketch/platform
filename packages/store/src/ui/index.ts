/** 界面状态。当前只放一条 toast，到时自动收起。 */
import { makeAutoObservable } from "mobx";
import "../config";

export type ToastLevel = "info" | "success" | "error";

export interface ToastPayload {
  message?: string;
  messageKey?: string;
  level?: ToastLevel;
}

export interface ToastItem {
  id: number;
  level: ToastLevel;
  message?: string;
  messageKey?: string;
}

const initState = {
  toast: null as ToastItem | null,
  seq: 0,
  timer: 0,
};

export const uiStore = makeAutoObservable({
  data: { ...initState },

  get hasToast(): boolean {
    return Boolean(this.data.toast);
  },

  showToast(input: ToastPayload) {
    const id = ++this.data.seq;
    this.data.toast = {
      id,
      level: input.level ?? "info",
      message: input.message,
      messageKey: input.messageKey,
    };
    if (typeof window === "undefined") return;
    window.clearTimeout(this.data.timer);
    this.data.timer = window.setTimeout(() => this.dismiss(id), 2400);
  },

  dismiss(id?: number) {
    if (id !== undefined && this.data.toast?.id !== id) return;
    this.data.toast = null;
  },
});
