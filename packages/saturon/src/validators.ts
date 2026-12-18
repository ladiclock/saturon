import { cache } from "./config.js";
import { isMathToken, isValidMath, CalcExpectedType } from "./calc.js";
import { calcContext, units } from "./math.js";

export type Validator = (str: string, args?: string[]) => boolean; // eslint-disable-line no-unused-vars

/**
 * Registered validators for core CSS grammar tokens such as numbers, percentages, angles and lengths.
 *
 * Every dimension validator also accepts math functions (`calc()`, `min()`, `sin()`, ...). Those are checked
 * against the calculation grammar and must resolve to the validator's type.
 */
export const validators = (() => {
    const NUM = String.raw`[+-]?(?:\d+\.\d+|\d+|\.\d+)(?:[eE][+-]?\d+)?`;
    const NUMBER_REGEX = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;
    const INTEGER_REGEX = /^[+-]?\d+$/;
    const PERCENT_REGEX = /^-?(?:\d+(?:\.\d+)?|\.\d+)%$/;
    const ANGLE_REGEX = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:deg|rad|turn|grad)$/;
    const RANGE_REGEX = /^\[([^,]+),([^\]]+)\]$/;
    const IDENTS_REGEX = /^idents\((.*)\)$/;
    const CALC_NUMBER_REGEX = new RegExp(`^${NUM}$`);
    const CALC_PERCENT_REGEX = new RegExp(`^${NUM}%$`);
    const CALC_DIMENSION_REGEX = new RegExp(`^(${NUM})([a-z_][\\w-]*)$`, "i");

    const getRange = (args?: string[]) => {
        if (!args) return undefined;
        for (let i = 0; i < args.length; i++) if (RANGE_REGEX.test(args[i])) return args[i];
        return undefined;
    };

    /** Reads the channel keywords a slot allows inside math functions, e.g. `idents(h,s,l,alpha)`. */
    const getIdents = (args?: string[]): string[] | undefined => {
        if (!args) return undefined;
        for (let i = 0; i < args.length; i++) {
            const match = IDENTS_REGEX.exec(args[i]);
            if (match) return match[1].split(",");
        }
        return undefined;
    };

    const checkRange = (val: number, rangeStr: string) => {
        let ranges = cache.get("ranges");

        if (!ranges) {
            ranges = new Map<string, { min: number; max: number }>();
            cache.set("ranges", ranges);
        }

        let bounds = ranges.get(rangeStr);

        if (!bounds) {
            const match = rangeStr.match(RANGE_REGEX)!;
            bounds = {
                min: match[1].trim() === "-INF" ? -Infinity : parseFloat(match[1]),
                max: match[2].trim() === "INF" || match[2].trim() === "+INF" ? Infinity : parseFloat(match[2]),
            };
            ranges.set(rangeStr, bounds);
        }

        if (bounds.min !== -Infinity && val < bounds.min) return false;
        if (bounds.max !== Infinity && val > bounds.max) return false;

        return true;
    };

    /** Builds a validator: literals go through `isLiteral`, math functions must resolve to `expected`. */
    // eslint-disable-next-line no-unused-vars
    const dimension = (expected: CalcExpectedType, isLiteral: (str: string) => boolean): Validator => {
        return (str, args) => {
            if (isMathToken(str)) return isValidMath(str, expected, getIdents(args));
            if (!isLiteral(str)) return false;

            const rangeArg = getRange(args);
            return rangeArg ? checkRange(parseFloat(str), rangeArg) : true;
        };
    };

    const isDimensionOf = (type: string) => (str: string) => {
        const match = CALC_DIMENSION_REGEX.exec(str);
        return !!match && units[match[2].toLowerCase()]?.type === type;
    };

    return {
        "<number>": dimension("number", (str) => NUMBER_REGEX.test(str)),
        "<integer>": dimension("integer", (str) => INTEGER_REGEX.test(str)),
        "<percentage>": dimension("percentage", (str) => PERCENT_REGEX.test(str)),
        "<angle>": dimension("angle", (str) => ANGLE_REGEX.test(str)),
        "<length>": dimension("length", isDimensionOf("length")),
        "<time>": dimension("time", isDimensionOf("time")),
        "<frequency>": dimension("frequency", isDimensionOf("frequency")),
        "<resolution>": dimension("resolution", isDimensionOf("resolution")),
        "<length-percentage>": dimension(
            "length-percentage",
            (str) => isDimensionOf("length")(str) || PERCENT_REGEX.test(str)
        ),
        "<angle-percentage>": dimension("angle-percentage", (str) => ANGLE_REGEX.test(str) || PERCENT_REGEX.test(str)),
        "<calc-number>": (str) => CALC_NUMBER_REGEX.test(str),
        "<calc-percentage>": (str) => CALC_PERCENT_REGEX.test(str),
        "<calc-dimension>": isDimensionOfAny(CALC_DIMENSION_REGEX),
        "<calc-dashed-ident>": (str) => /^--[\w-]+$/.test(str),
        "<calc-ident>": (str) => calcContext.idents.has(str),
    } satisfies Record<string, Validator>;
})();

function isDimensionOfAny(regex: RegExp): Validator {
    return (str) => {
        const match = regex.exec(str);
        return !!match && match[2].toLowerCase() in units;
    };
}
