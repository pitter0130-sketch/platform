/** MobX 运行配置：状态只通过 action 修改，保证共享状态变更可追踪。 */
import { configure } from "mobx";

configure({ enforceActions: "observed" });
