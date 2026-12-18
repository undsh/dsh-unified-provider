import { Context } from "@deepseek-ai/cordis";
declare const name = "dsh-unified-provider";
declare const inject: readonly ["webServer", "connection", "connection.authentication", "llm", "settings", "credentials"];
declare function apply(ctx: Context): Promise<void>;
export { apply, inject, name };