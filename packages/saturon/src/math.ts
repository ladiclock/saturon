/** A dimension that a calculation value can carry. `percent` is tracked as its own dimension. */
export type CalcDimension = "length" | "angle" | "time" | "frequency" | "resolution" | "flex" | "percent";

/**
 * The type of a calculation value: a map from dimension to exponent (`{}` is a plain `<number>`,
 * `{ length: 1 }` a `<length>`, `{ length: 2 }` an area, ...).
 */
export type CalcType = {
    /** Dimension exponents; zero exponents are never stored. */
    dims: Partial<Record<CalcDimension, number>>;

    /** True when a percentage was mixed into a dimension (e.g. `10px + 5%`), which only `<length-percentage>`-like slots accept. */
    hint?: boolean;
};

/** A value produced while evaluating a calculation. Angles are in `deg`, lengths in `px`, times in `s`, etc. */
export type CalcValue = {
    value: number;
    type: CalcType;
};

/** The definition of a unit: which dimension it measures and how to convert it to the canonical unit. */
export type UnitDef = {
    /** The dimension this unit measures. */
    type: Exclude<CalcDimension, "percent">;

    /** Multiplier converting a value in this unit to the canonical unit (px, deg, s, Hz, dppx, fr). */
    factor: number;
};

/**
 * The specification of a math function.
 *
 * The function name and parentheses are added automatically: a spec for `foo` with
 * `args: "<calc-sum>#"` produces the rule `<calc-fn-foo> = foo( <calc-sum># )`.
 */
export type MathFunctionSpec = {
    /** Grammar of what sits between the parentheses, written in the same syntax as every other rule. */
    args: string;

    /**
     * Evaluates the matched arguments. Every `<calc-sum>` arrives as a {@link CalcValue}; keywords matched by
     * the argument grammar (such as `round()`'s strategy or `clamp()`'s `none`) arrive as lowercase strings.
     *
     * @throws If the argument types are invalid for this function.
     */
    evaluate: (args: Array<CalcValue | string>, name: string) => CalcValue; // eslint-disable-line no-unused-vars
};

/** Mutable context shared with the `<calc-ident>` validator while a calculation is being matched. */
export const calcContext: {
    /** Bare identifiers allowed in the calculation being matched. */
    idents: ReadonlySet<string>;

    /** Whether a percentage may be added to a dimension (`10px + 5%`). Only `<length-percentage>`-like slots allow it. */
    percentHints: boolean;
} = { idents: new Set(), percentHints: false };

/** The type of a plain `<number>`. */
export const NUMBER: CalcType = { dims: {} };

/**
 * Creates the type of a single dimension.
 *
 * @param dim - The dimension.
 * @param exp - The exponent. Defaults to 1.
 */
export function dimType(dim: CalcDimension, exp = 1): CalcType {
    return { dims: { [dim]: exp } };
}

/** Whether two types carry exactly the same dimensions. */
export function sameDims(a: CalcType, b: CalcType): boolean {
    const ka = Object.keys(a.dims) as CalcDimension[];
    const kb = Object.keys(b.dims) as CalcDimension[];
    return ka.length === kb.length && ka.every((k) => a.dims[k] === b.dims[k]);
}

/** Whether the type is a plain `<number>`. */
export function isNumberType(t: CalcType): boolean {
    return !t.hint && Object.keys(t.dims).length === 0;
}

/** Whether the type is exactly one dimension with exponent 1 (and no percent hint). */
export function isDimension(t: CalcType, dim: CalcDimension): boolean {
    return !t.hint && sameDims(t, dimType(dim));
}

/** A human-readable name for a type, used in error messages. */
export function typeName(t: CalcType): string {
    const keys = Object.keys(t.dims) as CalcDimension[];
    if (keys.length === 0) return t.hint ? "percent-hinted number" : "number";
    return keys.map((k) => (t.dims[k] === 1 ? k : `${k}^${t.dims[k]}`)).join(" * ") + (t.hint ? " (with percent)" : "");
}

const isPercent = (t: CalcType) => !t.hint && sameDims(t, dimType("percent"));
const isSingleDim = (t: CalcType) => {
    const keys = Object.keys(t.dims) as CalcDimension[];
    return keys.length === 1 && keys[0] !== "percent" && t.dims[keys[0]] === 1;
};

/**
 * Resolves the type of `A + B` / `A - B` (also used to unify arguments of `min()`, `max()`, ...).
 *
 * @throws If the types are inconsistent.
 */
export function addTypes(a: CalcType, b: CalcType, op = "+"): CalcType {
    if (sameDims(a, b)) return { dims: a.dims, hint: a.hint || b.hint };
    if (calcContext.percentHints) {
        if (isPercent(a) && isSingleDim(b)) return { dims: b.dims, hint: true };
        if (isPercent(b) && isSingleDim(a)) return { dims: a.dims, hint: true };
    }
    throw new Error(`Cannot ${op} mismatched units: ${typeName(a)} and ${typeName(b)}`);
}

/** Resolves the type of `A * B`. */
export function mulTypes(a: CalcType, b: CalcType): CalcType {
    return combine(a, b, 1);
}

/** Resolves the type of `A / B`. */
export function divTypes(a: CalcType, b: CalcType): CalcType {
    return combine(a, b, -1);
}

function combine(a: CalcType, b: CalcType, sign: 1 | -1): CalcType {
    const dims: CalcType["dims"] = { ...a.dims };
    for (const k of Object.keys(b.dims) as CalcDimension[]) {
        const e = (dims[k] ?? 0) + sign * (b.dims[k] as number);
        if (e === 0) delete dims[k];
        else dims[k] = e;
    }
    return { dims, hint: a.hint || b.hint };
}

/** Unifies the types of a list of values the way `min()`/`max()` require. */
export function unify(values: CalcValue[], fn: string): CalcType {
    return values.map((v) => v.type).reduce((acc, t) => addTypes(acc, t, fn));
}

/**
 * Registered units, keyed by lowercase name.
 *
 * @remarks
 * Font-relative and viewport-relative lengths cannot be known without a rendering context, so they use
 * fixed approximations (16px font, 1280x720 viewport). They are accurate enough for type checking and `sign()`.
 */
export const units: Record<string, UnitDef> = (() => {
    const u: Record<string, UnitDef> = {};
    const add = (names: string[], type: UnitDef["type"], factor: number) => {
        for (const n of names) u[n] = { type, factor };
    };

    add(["px"], "length", 1);
    add(["cm"], "length", 96 / 2.54);
    add(["mm"], "length", 96 / 25.4);
    add(["q"], "length", 96 / 101.6);
    add(["in"], "length", 96);
    add(["pt"], "length", 96 / 72);
    add(["pc"], "length", 16);
    add(["em", "rem"], "length", 16);
    add(["ex", "rex", "ch", "rch"], "length", 8);
    add(["cap", "rcap"], "length", 11);
    add(["ic", "ric"], "length", 16);
    add(["lh", "rlh"], "length", 18);

    for (const p of ["", "s", "l", "d", "cq"]) {
        add([`${p}vw`, `${p}vi`], "length", 12.8);
        add([`${p}vh`, `${p}vb`], "length", 7.2);
        add([`${p}vmin`], "length", 7.2);
        add([`${p}vmax`], "length", 12.8);
    }
    add(["cqw", "cqi"], "length", 12.8);
    add(["cqh", "cqb"], "length", 7.2);

    add(["deg"], "angle", 1);
    add(["grad"], "angle", 0.9);
    add(["rad"], "angle", 180 / Math.PI);
    add(["turn"], "angle", 360);

    add(["s"], "time", 1);
    add(["ms"], "time", 0.001);

    add(["hz"], "frequency", 1);
    add(["khz"], "frequency", 1000);

    add(["dppx", "x"], "resolution", 1);
    add(["dpi"], "resolution", 1 / 96);
    add(["dpcm"], "resolution", 2.54 / 96);

    add(["fr"], "flex", 1);
    return u;
})();

/** Registered `<calc-keyword>` constants, keyed by lowercase name. */
export const mathConstants: Record<string, number> = {
    e: Math.E,
    pi: Math.PI,
    infinity: Infinity,
    "-infinity": -Infinity,
    nan: NaN,
};

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

const values = (args: Array<CalcValue | string>): CalcValue[] =>
    args.filter((a): a is CalcValue => typeof a !== "string");

const number = (v: CalcValue, fn: string): number => {
    if (!isNumberType(v.type)) throw new Error(`${fn}() requires a number but got ${typeName(v.type)}`);
    return v.value;
};

const mk = (value: number, type: CalcType = NUMBER): CalcValue => ({ value, type });

/** `mod()` per spec: the result takes the sign of the divisor. */
function cssMod(a: number, b: number): number {
    if (Number.isNaN(a) || Number.isNaN(b) || !Number.isFinite(a) || b === 0) return NaN;
    if (!Number.isFinite(b)) return Math.sign(a) === Math.sign(b) || a === 0 ? a : NaN;
    const r = a % b;
    return r !== 0 && r < 0 !== b < 0 ? r + b : r;
}

/** `rem()` per spec: the result takes the sign of the dividend. */
function cssRem(a: number, b: number): number {
    if (Number.isNaN(a) || Number.isNaN(b) || !Number.isFinite(a) || b === 0) return NaN;
    if (!Number.isFinite(b)) return a;
    return a % b;
}

/** `round()` per spec, including the infinity corner cases. */
function cssRound(strategy: string, a: number, b: number): number {
    if (Number.isNaN(a) || Number.isNaN(b) || b === 0) return NaN;
    if (!Number.isFinite(a)) return Number.isFinite(b) ? a : NaN;
    b = Math.abs(b);

    if (!Number.isFinite(b)) {
        const neg = a < 0 || Object.is(a, -0);
        switch (strategy) {
            case "up":
                return a > 0 ? Infinity : neg ? -0 : 0;
            case "down":
                return a < 0 ? -Infinity : neg ? -0 : 0;
            default:
                return neg ? -0 : 0;
        }
    }

    const q = a / b;
    switch (strategy) {
        case "up":
            return Math.ceil(q) * b;
        case "down":
            return Math.floor(q) * b;
        case "to-zero":
            return Math.trunc(q) * b;
        default:
            return Math.round(q) * b;
    }
}

function angleOrNumberToRadians(v: CalcValue, fn: string): number {
    if (isNumberType(v.type)) return v.value;
    if (isDimension(v.type, "angle")) return v.value * DEG_TO_RAD;
    throw new Error(`${fn}() requires a number or an angle but got ${typeName(v.type)}`);
}

/**
 * Registered math functions, keyed by lowercase name.
 *
 * Add an entry (or use `Color.register("math-functions", ...)`) and the grammar, tokenizer and evaluator
 * pick it up automatically.
 */
export const mathFunctions: Record<string, MathFunctionSpec> = {
    calc: {
        args: "<calc-sum>",
        evaluate: (args) => values(args)[0],
    },

    min: {
        args: "<calc-sum>#",
        evaluate: (args, name) => {
            const v = values(args);
            return mk(Math.min(...v.map((x) => x.value)), unify(v, name));
        },
    },

    max: {
        args: "<calc-sum>#",
        evaluate: (args, name) => {
            const v = values(args);
            return mk(Math.max(...v.map((x) => x.value)), unify(v, name));
        },
    },

    clamp: {
        args: "[ none | <calc-sum> ] , <calc-sum> , [ none | <calc-sum> ]",
        evaluate: (args, name) => {
            const [lo, val, hi] = args.map((a) => (typeof a === "string" ? null : a));
            const present = [lo, val, hi].filter((x): x is CalcValue => x !== null);
            const type = unify(present, name);
            let result = (val as CalcValue).value;
            if (hi) result = Math.min(result, hi.value);
            if (lo) result = Math.max(lo.value, result);
            return mk(result, type);
        },
    },

    round: {
        args: "[ <rounding-strategy> , ]? <calc-sum> [ , <calc-sum> ]?",
        evaluate: (args, name) => {
            const strategy = typeof args[0] === "string" ? args[0] : "nearest";
            const [a, b] = values(args);
            if (!b) return mk(cssRound(strategy, number(a, name), 1));
            return mk(cssRound(strategy, a.value, b.value), unify([a, b], name));
        },
    },

    mod: {
        args: "<calc-sum> , <calc-sum>",
        evaluate: (args, name) => {
            const [a, b] = values(args);
            return mk(cssMod(a.value, b.value), unify([a, b], name));
        },
    },

    rem: {
        args: "<calc-sum> , <calc-sum>",
        evaluate: (args, name) => {
            const [a, b] = values(args);
            return mk(cssRem(a.value, b.value), unify([a, b], name));
        },
    },

    sin: { args: "<calc-sum>", evaluate: (args, name) => mk(Math.sin(angleOrNumberToRadians(values(args)[0], name))) },
    cos: { args: "<calc-sum>", evaluate: (args, name) => mk(Math.cos(angleOrNumberToRadians(values(args)[0], name))) },
    tan: { args: "<calc-sum>", evaluate: (args, name) => mk(Math.tan(angleOrNumberToRadians(values(args)[0], name))) },

    asin: {
        args: "<calc-sum>",
        evaluate: (args, name) => mk(Math.asin(number(values(args)[0], name)) * RAD_TO_DEG, dimType("angle")),
    },
    acos: {
        args: "<calc-sum>",
        evaluate: (args, name) => mk(Math.acos(number(values(args)[0], name)) * RAD_TO_DEG, dimType("angle")),
    },
    atan: {
        args: "<calc-sum>",
        evaluate: (args, name) => mk(Math.atan(number(values(args)[0], name)) * RAD_TO_DEG, dimType("angle")),
    },
    atan2: {
        args: "<calc-sum> , <calc-sum>",
        evaluate: (args, name) => {
            const [y, x] = values(args);
            unify([y, x], name);
            return mk(Math.atan2(y.value, x.value) * RAD_TO_DEG, dimType("angle"));
        },
    },

    pow: {
        args: "<calc-sum> , <calc-sum>",
        evaluate: (args, name) => {
            const [a, b] = values(args);
            return mk(Math.pow(number(a, name), number(b, name)));
        },
    },
    sqrt: { args: "<calc-sum>", evaluate: (args, name) => mk(Math.sqrt(number(values(args)[0], name))) },
    hypot: {
        args: "<calc-sum>#",
        evaluate: (args, name) => {
            const v = values(args);
            return mk(Math.hypot(...v.map((x) => x.value)), unify(v, name));
        },
    },
    log: {
        args: "<calc-sum> [ , <calc-sum> ]?",
        evaluate: (args, name) => {
            const [a, b] = values(args);
            const x = number(a, name);
            return mk(b ? Math.log(x) / Math.log(number(b, name)) : Math.log(x));
        },
    },
    exp: { args: "<calc-sum>", evaluate: (args, name) => mk(Math.exp(number(values(args)[0], name))) },

    abs: {
        args: "<calc-sum>",
        evaluate: (args) => {
            const v = values(args)[0];
            return mk(Math.abs(v.value), v.type);
        },
    },
    sign: { args: "<calc-sum>", evaluate: (args) => mk(Math.sign(values(args)[0].value)) },
};

/** The keywords accepted as `round()`'s first argument. */
export const roundingStrategies = ["nearest", "up", "down", "to-zero"];

/**
 * Whether a name refers to a registered math function.
 *
 * @param name - The lowercase function name.
 */
export function isMathFunction(name: string): boolean {
    return Object.prototype.hasOwnProperty.call(mathFunctions, name);
}
