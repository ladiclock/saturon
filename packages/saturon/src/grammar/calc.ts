import { mathConstants, mathFunctions, roundingStrategies } from "../math.js";
import { sharedGrammar } from "./shared.js";

/**
 * Generates the grammar rule for one math function.
 *
 * @param name - The function name.
 * @param args - The grammar of its arguments.
 * @returns The rule name and its expression.
 */
export function generateMathFunctionGrammar(name: string, args: string): { ruleName: string; expr: string } {
    return { ruleName: `<calc-fn-${name}>`, expr: `${name} ( ${args} )` };
}

/**
 * Builds the calculation grammar (CSS Values and Units Level 4, section 10.8) from the registered math
 * functions and constants.
 *
 * Quoted terms such as `'+'` are literal tokens. `+` and `-` only reach the grammar as operators when the
 * tokenizer saw whitespace on both sides, which is how the spec's whitespace rule is enforced.
 *
 * @returns The grammar source text.
 */
export function buildCalcGrammar(): string {
    const functionRules: string[] = [];
    const functionNames: string[] = [];

    for (const [name, spec] of Object.entries(mathFunctions)) {
        const { ruleName, expr } = generateMathFunctionGrammar(name, spec.args);
        functionRules.push(`${ruleName} = ${expr}`);
        functionNames.push(ruleName);
    }

    return `
/* ==========================================================================
   Calculation Grammar
   ========================================================================== */
<calc-sum> = <calc-product> [ [ '+' | '-' ] <calc-product> ]*
<calc-product> = <calc-value> [ [ '*' | '/' ] <calc-value> ]*
<calc-value> = <calc-number> | <calc-dimension> | <calc-percentage> | <calc-keyword> | <calc-var> | <calc-ident> | ( <calc-sum> ) | <math-function>
<calc-keyword> = ${Object.keys(mathConstants).join(" | ")}
<calc-var> = var ( <calc-dashed-ident> )
<rounding-strategy> = ${roundingStrategies.join(" | ")}

/* ==========================================================================
   Math Functions
   ========================================================================== */
<math-function> = ${functionNames.join(" | ")}
${functionRules.join("\n")}
${sharedGrammar}`;
}

/** The calculation grammar for the math functions registered at load time. Use {@link buildCalcGrammar} after registering more. */
export const calcGrammar = buildCalcGrammar();
