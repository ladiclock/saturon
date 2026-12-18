import { colorGrammar } from "./color.js";
import { sharedGrammar } from "./shared.js";

export * from "./color.js";
export * from "./calc.js";
export * from "./shared.js";

/**
 * The grammar used by the color parser: the color grammar followed by the shared CSS productions.
 *
 * The calculation grammar is deliberately not part of this text. `calc()` and the other math functions are
 * single tokens to the color grammar; their contents are matched against their own grammar (see `calc.ts`).
 */
export const grammar = `${colorGrammar}\n${sharedGrammar}`;
