import { buildCalcGrammar } from "./grammar/calc.js";
import {
    addTypes,
    calcContext,
    CalcDimension,
    CalcType,
    CalcValue,
    dimType,
    divTypes,
    isDimension,
    isMathFunction,
    isNumberType,
    mathConstants,
    mathFunctions,
    mulTypes,
    NUMBER,
    typeName,
    units,
} from "./math.js";
import type { ComponentDefinition } from "./converters.js";
import { GrammarNode, MatchResult, matchRule, ParseNode, parseGrammar } from "./syntax.js";

export * from "./math.js";

/** The slot types a calculation can be validated against. */
export type CalcExpectedType =
    | "number"
    | "integer"
    | "percentage"
    | "angle"
    | "length"
    | "time"
    | "frequency"
    | "resolution"
    | "length-percentage"
    | "angle-percentage";

/**
 * Converts a percentage into a component value.
 *
 * @param percent - The percentage, e.g. `50` for `50%`.
 * @param type - The expected component definition type.
 * @param min - Lower bound of the component range.
 * @param max - Upper bound of the component range.
 * @returns The component value.
 */
export function percentToValue(percent: number, type: ComponentDefinition["value"], min: number, max: number): number {
    if (type === "percentage") return percent;
    if (type === "alpha-value") return percent / 100;
    if (min < 0 && max > 0) return ((percent / 100) * (max - min)) / 2;
    return (percent / 100) * (max - min) + min;
}

/**
 * Parses a percentage-like CSS value into a numeric component value.
 *
 * @param str - The percentage string to parse.
 * @param type - The expected component definition type.
 * @param min - Lower bound of the component range.
 * @param max - Upper bound of the component range.
 * @returns The parsed numeric value.
 * @throws If the string is not a valid percentage.
 */
export function parsePercent(str: string, type: ComponentDefinition["value"], min: number, max: number) {
    const percent = parseFloat(str);
    if (isNaN(percent)) throw new Error(`Invalid percentage: '${str}'.`);
    return percentToValue(percent, type, min, max);
}

/**
 * Parses a CSS hue token into a numeric degree value.
 *
 * @param str - The hue value, including an optional unit such as `deg`, `rad`, `grad`, or `turn`.
 * @returns The hue value in degrees.
 * @throws If the hue is not a valid number.
 */
export function parseHue(str: string) {
    const val = parseFloat(str);
    if (isNaN(val)) throw new Error(`Invalid hue: '${str}'.`);
    if (str.endsWith("deg")) return val;
    if (str.endsWith("grad")) return val * 0.9;
    if (str.endsWith("rad")) return val * (180 / Math.PI);
    if (str.endsWith("turn")) return val * 360;
    return val;
}

const NUMBER_RE = /[+-]?(?:\d+\.\d+|\d+|\.\d+)(?:e[+-]?\d+)?/iy;
const UNIT_RE = /%|[a-z_][\w-]*/iy;
const IDENT_RE = /-{0,2}[a-z_][\w-]*/iy;

/** Marker prefix for a `+` or `-` that is not surrounded by whitespace: never matches the grammar. */
const BAD_OPERATOR = "!";

const isWs = (c: string | undefined) => c === " " || c === "\t" || c === "\n" || c === "\r" || c === "\f";
const isDigit = (c: string | undefined) => c !== undefined && c >= "0" && c <= "9";

/**
 * Splits a math function call into grammar tokens.
 *
 * Numbers keep their unit (`10px`, `50%`) and sign (`-5`). A `+` or `-` becomes an operator token only when
 * it is surrounded by whitespace, as the spec requires; anywhere else it either belongs to a number or
 * identifier or becomes a poisoned token that no rule accepts.
 *
 * @param input - The full call, e.g. `calc(1px + 2px)`.
 * @returns The lowercase tokens.
 * @throws On characters that cannot appear in a calculation.
 */
export function tokenizeMath(input: string): string[] {
    const out: string[] = [];
    const len = input.length;
    let i = 0;

    while (i < len) {
        const c = input[i];

        if (isWs(c)) {
            i++;
            continue;
        }

        if (c === "/" && input[i + 1] === "*") {
            const end = input.indexOf("*/", i + 2);
            i = end === -1 ? len : end + 2;
            continue;
        }

        if (c === "(" || c === ")" || c === "," || c === "*" || c === "/") {
            out.push(c);
            i++;
            continue;
        }

        if (c === "+" || c === "-") {
            const next = input[i + 1];
            const startsNumber = isDigit(next) || (next === "." && isDigit(input[i + 2]));
            const startsIdent = c === "-" && next !== undefined && /[a-z_-]/i.test(next);

            if (!startsNumber && !startsIdent) {
                const spaced = i > 0 && isWs(input[i - 1]) && isWs(next);
                out.push(spaced ? c : BAD_OPERATOR + c);
                i++;
                continue;
            }
        }

        NUMBER_RE.lastIndex = i;
        const num = NUMBER_RE.exec(input);
        if (num) {
            i += num[0].length;
            UNIT_RE.lastIndex = i;
            const unit = UNIT_RE.exec(input);
            let token = num[0];
            if (unit) {
                token += unit[0];
                i += unit[0].length;
            }
            out.push(token.toLowerCase());
            continue;
        }

        IDENT_RE.lastIndex = i;
        const ident = IDENT_RE.exec(input);
        if (ident) {
            out.push(ident[0].toLowerCase());
            i += ident[0].length;
            continue;
        }

        throw new Error(`Unexpected character in calculation: '${c}'`);
    }

    return out;
}

let calcGrammarMap: Record<string, GrammarNode> | null = null;
const validationCache = new Map<string, boolean>();

/**
 * Returns the parsed calculation grammar, building it on first use.
 *
 * It is built lazily because it depends on `syntax.ts`, which itself depends on the validators that call back into this module.
 */
export function getCalcGrammarMap(): Record<string, GrammarNode> {
    return (calcGrammarMap ??= parseGrammar(buildCalcGrammar()));
}

/** Drops the cached calculation grammar. Call after registering math functions, constants or units. */
export function resetCalcGrammar(): void {
    calcGrammarMap = null;
    validationCache.clear();
}

/** Whether a token is a call to a registered math function, e.g. `calc(...)` or `min(...)`. */
export function isMathToken(token: string): boolean {
    if (token.charCodeAt(token.length - 1) !== 41) return false;
    const open = token.indexOf("(");
    return open > 0 && isMathFunction(token.slice(0, open).toLowerCase());
}

type Env = Record<string, number> | null;

/** Evaluates a matched calculation parse tree. `env === null` means validation: identifiers and `var()` evaluate to 1. */
function evaluateNode(node: ParseNode, env: Env): CalcValue {
    const kids = Array.isArray(node.value) ? node.value : [];

    switch (node.type) {
        case "<calc-sum>": {
            let acc = evaluateNode(kids[0], env);
            for (let i = 1; i < kids.length; i += 2) {
                const op = kids[i].value as string;
                const rhs = evaluateNode(kids[i + 1], env);
                acc = {
                    value: op === "+" ? acc.value + rhs.value : acc.value - rhs.value,
                    type: addTypes(acc.type, rhs.type, op),
                };
            }
            return acc;
        }

        case "<calc-product>": {
            let acc = evaluateNode(kids[0], env);
            for (let i = 1; i < kids.length; i += 2) {
                const op = kids[i].value as string;
                const rhs = evaluateNode(kids[i + 1], env);
                acc =
                    op === "*"
                        ? { value: acc.value * rhs.value, type: mulTypes(acc.type, rhs.type) }
                        : { value: acc.value / rhs.value, type: divTypes(acc.type, rhs.type) };
            }
            return acc;
        }

        case "<calc-value>":
            return kids[0].type === "symbol" ? evaluateNode(kids[1], env) : evaluateNode(kids[0], env);

        case "<math-function>":
            return evaluateNode(kids[0], env);

        case "<calc-number>":
            return { value: Number(node.value), type: NUMBER };

        case "<calc-percentage>":
            return { value: parseFloat(node.value as string), type: dimType("percent") };

        case "<calc-dimension>": {
            const token = node.value as string;
            const numberPart = /^[+-]?(?:\d+\.\d+|\d+|\.\d+)(?:e[+-]?\d+)?/i.exec(token)![0];
            const unit = units[token.slice(numberPart.length)];
            return { value: parseFloat(numberPart) * unit.factor, type: dimType(unit.type as CalcDimension) };
        }

        case "<calc-keyword>":
            return { value: mathConstants[kids[0].value as string], type: NUMBER };

        case "<calc-ident>": {
            const name = node.value as string;
            if (env === null) return { value: 1, type: NUMBER };
            const v = env[name];
            if (v === undefined) throw new Error(`Unknown variable: ${name}`);
            // A missing component (`none`) is 0 inside math.
            return { value: Number.isNaN(v) ? 0 : v, type: NUMBER };
        }

        case "<calc-var>": {
            const name = kids[2].value as string;
            if (env === null) return { value: 1, type: NUMBER };
            const v = env[name];
            if (v === undefined) throw new Error(`Unknown variable: ${name}`);
            return { value: v, type: NUMBER };
        }
    }

    if (node.type.startsWith("<calc-fn-")) {
        const name = (kids[0].value as string).toLowerCase();
        const args = kids
            .slice(2, -1)
            .filter((k) => k.type !== "symbol")
            .map((k) => (k.type === "<calc-sum>" ? evaluateNode(k, env) : leafText(k)));
        return mathFunctions[name].evaluate(args, name);
    }

    throw new Error(`No evaluator for calculation node: ${node.type}`);
}

function leafText(node: ParseNode): string {
    return Array.isArray(node.value) ? leafText(node.value[0]) : node.value;
}

/**
 * Matches a math function call against the calculation grammar and evaluates it.
 *
 * @param token - The whole call, e.g. `calc(1 + 2)`.
 * @param idents - Bare identifiers allowed inside the calculation.
 * @param env - Values for those identifiers (and `var()`), or `null` to only type-check.
 * @returns The value and its type.
 * @throws If the call does not match the grammar or its types are inconsistent.
 */
function runMath(token: string, idents: ReadonlySet<string>, env: Env, percentHints = false): CalcValue {
    const tokens = tokenizeMath(token);
    const previous = { ...calcContext };
    calcContext.idents = idents;
    calcContext.percentHints = percentHints;

    try {
        const results: MatchResult[] = matchRule("<math-function>", tokens, 0, getCalcGrammarMap(), new Map(), null);
        const full = results.find((r) => r.success && r.nextIndex === tokens.length);
        if (!full) throw new Error(`Invalid calculation: '${token}'`);
        return evaluateNode(full.nodes[0], env);
    } finally {
        Object.assign(calcContext, previous);
    }
}

function matchesExpected(type: CalcType, expected: CalcExpectedType): boolean {
    switch (expected) {
        case "number":
        case "integer":
            return isNumberType(type);
        case "percentage":
            return isDimension(type, "percent");
        case "length-percentage":
        case "angle-percentage": {
            const dim = expected.slice(0, expected.indexOf("-")) as CalcDimension;
            return isDimension(type, "percent") || (Object.keys(type.dims).length === 1 && type.dims[dim] === 1);
        }
        default:
            return isDimension(type, expected);
    }
}

/**
 * Checks whether a math function call is a valid calculation that resolves to the expected type.
 *
 * Used by the `<number>`, `<percentage>`, `<angle>`, `<length>`, ... validators, which is what makes
 * `calc()` participate in validation instead of being skipped.
 *
 * @param token - The whole call, e.g. `calc(1 + 2)`.
 * @param expected - The type the slot requires.
 * @param idents - Bare identifiers allowed in this slot (the channel keywords of a relative color).
 * @returns True if the call is grammatical and type-correct.
 */
export function isValidMath(token: string, expected: CalcExpectedType, idents: readonly string[] = []): boolean {
    const key = `${expected}|${idents.join(",")}|${token}`;
    const percentHints = expected.endsWith("-percentage") && expected !== "percentage";
    const cached = validationCache.get(key);
    if (cached !== undefined) return cached;

    let ok: boolean;
    try {
        ok = matchesExpected(runMath(token, new Set(idents), null, percentHints).type, expected);
    } catch {
        ok = false;
    }

    if (validationCache.size > 2000) validationCache.clear();
    validationCache.set(key, ok);
    return ok;
}

/**
 * Evaluates a math function call into a component value.
 *
 * @param token - The whole call, e.g. `calc(l / 2)`.
 * @param type - The expected component definition type.
 * @param base - Values for the identifiers allowed in the calculation.
 * @param min - Lower bound of the component range.
 * @param max - Upper bound of the component range.
 * @returns The computed numeric result. `NaN` resolves to 0; infinities are kept.
 * @throws If the call is invalid or resolves to something that is not a number, angle or percentage.
 */
export function evaluateMath(
    token: string,
    type: ComponentDefinition["value"],
    base: Record<string, number>,
    min: number,
    max: number
): number {
    const { value, type: resultType } = runMath(token, new Set(Object.keys(base)), base);

    let result: number;
    if (isNumberType(resultType) || isDimension(resultType, "angle")) result = value;
    else if (isDimension(resultType, "percent")) result = percentToValue(value, type, min, max);
    else throw new Error(`calc() resolved to ${typeName(resultType)}, which is invalid for a color component`);

    return Number.isNaN(result) ? 0 : result;
}

/**
 * Evaluates a CSS `calc()` expression using the provided component context.
 *
 * @param expr - The expression body without the `calc(` / `)` wrapper.
 * @param type - The expected component definition type.
 * @param base - The environment of known variable values.
 * @param min - Lower bound of the component range.
 * @param max - Upper bound of the component range.
 * @returns The computed numeric result.
 */
export function parseCalcExpression(
    expr: string,
    type: ComponentDefinition["value"],
    base: Record<string, number>,
    min: number,
    max: number
) {
    return evaluateMath(`calc(${expr})`, type, base, min, max);
}
