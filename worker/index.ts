import { createApp } from "./app";

export type { AppEnv } from "./app-env";

export default createApp() satisfies ExportedHandler<Env>;
