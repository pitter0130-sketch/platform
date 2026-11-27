import { makeAutoObservable } from "mobx";
import "../config";

const initState = {
  path: null as string | null,
  seq: 0,
};

export const navStore = makeAutoObservable({
  data: { ...initState },

  /** 子应用请求主应用跳转。seq 变化才触发，同一 path 连点也有效。 */
  push(path: string) {
    this.data.path = path;
    this.data.seq += 1;
  },
});
