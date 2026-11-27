"use client";

/**
 * React.lazy 包一层 preload：悬停/空闲时先 import()，点进去不再等 chunk。
 * factory 必须和 lazy 用同一函数，webpack 才会打成同一个异步 chunk。
 */
import { lazy, type ComponentType, type LazyExoticComponent } from "react";

export type LazyPage<P = object> = LazyExoticComponent<ComponentType<P>> & {
  preload: () => Promise<{ default: ComponentType<P> }>;
};

/** 做成可预取的懒加载组件。preload 和渲染共用同一次 import。 */
export function lazyWithPreload<P = object>(factory: () => Promise<{ default: ComponentType<P> }>): LazyPage<P> {
  return Object.assign(lazy(factory), { preload: factory });
}
