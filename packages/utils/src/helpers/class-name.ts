/** 拼类名，丢掉空值。 */
export function joinClass(...names: Array<string | false | null | undefined>) {
  return names.filter(Boolean).join(" ");
}
