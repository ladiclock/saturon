/**
 * Shared CSS productions: value types that both the color grammar and the calculation grammar build on.
 *
 * Leaf types such as `<number>`, `<percentage>`, `<angle>`, `<length>` and `<length-percentage>` are not written here
 * as rules; they are backed by validators (see `validators.ts`) because they are tokens, not sequences of tokens.
 */
export const sharedGrammar = `
/* ==========================================================================
   Shared CSS Productions
   ========================================================================== */
<alpha-value> = <number> | <percentage>
<hue> = <number> | <angle>
<number-percentage> = <number> | <percentage>
`;
